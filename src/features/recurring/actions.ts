"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { metric } from "@vercel/functions";
import { createClient } from "@/lib/supabase/server";
import { checkAndNotifyBudgetThreshold } from "@/lib/push/budget-alerts";
import { recurringTransactionSchema } from "@/lib/validators/schemas";
import { advanceRecurringDate } from "@/features/recurring/utils";
import { getTodayWIB } from "@/lib/utils/format";
import type { ActionResult } from "@/features/family/actions";
import type { RecurringFrequency } from "@/types/database";

function makeDeterministicUuid(seed: string): string {
  const hex = crypto.createHash("sha256").update(seed).digest("hex").slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(
    17,
    20
  )}-${hex.slice(20, 32)}`;
}

export async function createRecurringAction(input: {
  familyId: string;
  jenis: "masuk" | "keluar";
  nominal: number;
  categoryId: string;
  catatan?: string | null;
  frekuensi: RecurringFrequency;
  tanggalBerikutnya: string;
}): Promise<ActionResult> {
  const parsed = recurringTransactionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data transaksi rutin tidak valid.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sesi berakhir." };

  const d = parsed.data;
  const { error } = await supabase.from("recurring_transactions").insert({
    family_id: d.familyId,
    user_id: user.id,
    jenis: d.jenis,
    nominal: d.nominal,
    category_id: d.categoryId,
    catatan: d.catatan || null,
    frekuensi: d.frekuensi,
    tanggal_berikutnya: d.tanggalBerikutnya,
    aktif: true,
  });

  if (error) {
    metric("kanthong.recurring.created", 1, { outcome: "error" });
    return { ok: false, error: error.message };
  }

  metric("kanthong.recurring.created", 1, { outcome: "success" });
  revalidatePath("/rutin");
  return { ok: true };
}

export async function updateRecurringAction(
  id: string,
  input: {
    familyId: string;
    jenis: "masuk" | "keluar";
    nominal: number;
    categoryId: string;
    catatan?: string | null;
    frekuensi: RecurringFrequency;
    tanggalBerikutnya: string;
  }
): Promise<ActionResult> {
  const parsed = recurringTransactionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data transaksi rutin tidak valid.",
    };
  }

  const supabase = await createClient();
  const d = parsed.data;
  const { error } = await supabase
    .from("recurring_transactions")
    .update({
      jenis: d.jenis,
      nominal: d.nominal,
      category_id: d.categoryId,
      catatan: d.catatan || null,
      frekuensi: d.frekuensi,
      tanggal_berikutnya: d.tanggalBerikutnya,
    })
    .eq("id", id)
    .eq("family_id", d.familyId);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/rutin");
  return { ok: true };
}

export async function toggleRecurringActiveAction(
  id: string,
  familyId: string,
  aktif: boolean
): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("recurring_transactions")
    .update({ aktif })
    .eq("id", id)
    .eq("family_id", familyId);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/rutin");
  return { ok: true };
}

export async function deleteRecurringAction(
  id: string,
  familyId: string
): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("recurring_transactions")
    .delete()
    .eq("id", id)
    .eq("family_id", familyId);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/rutin");
  return { ok: true };
}

export async function runRecurringNowAction(
  id: string,
  familyId: string
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sesi berakhir." };

  const { data: rec, error: fetchErr } = await supabase
    .from("recurring_transactions")
    .select("*")
    .eq("id", id)
    .eq("family_id", familyId)
    .maybeSingle();

  if (fetchErr || !rec) {
    return { ok: false, error: "Template transaksi rutin tidak ditemukan." };
  }

  const today = getTodayWIB();
  const mutationId = makeDeterministicUuid(
    `manual-run:${rec.id}:${today}:${Date.now()}`
  );

  const { error: insertErr } = await supabase.from("transactions").insert({
    family_id: familyId,
    user_id: user.id,
    created_by: user.id,
    jenis: rec.jenis,
    nominal: Number(rec.nominal),
    category_id: rec.category_id,
    tanggal: today,
    catatan: rec.catatan,
    pribadi: false,
    sumber_input: "recurring",
    recurring_id: rec.id,
    client_mutation_id: mutationId,
  });

  if (insertErr) {
    return { ok: false, error: insertErr.message };
  }

  // Majukan jadwal berikutnya agar tidak tercatat ganda di tanggal jatuh tempo terdekat
  const baseDate =
    (rec.tanggal_berikutnya as string) >= today
      ? (rec.tanggal_berikutnya as string)
      : today;
  const nextDate = advanceRecurringDate(
    baseDate,
    rec.frekuensi as RecurringFrequency
  );

  await supabase
    .from("recurring_transactions")
    .update({ tanggal_berikutnya: nextDate })
    .eq("id", rec.id)
    .eq("family_id", familyId);

  if (rec.jenis === "keluar") {
    after(() =>
      checkAndNotifyBudgetThreshold(familyId, String(rec.category_id), today)
    );
  }

  metric("kanthong.recurring.run_now", 1, { outcome: "success" });
  revalidatePath("/");
  revalidatePath("/transaksi");
  revalidatePath("/anggaran");
  revalidatePath("/laporan");
  revalidatePath("/rutin");
  return { ok: true };
}
