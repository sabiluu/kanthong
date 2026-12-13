"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { metric } from "@vercel/functions";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkAndNotifyBudgetThreshold } from "@/lib/push/budget-alerts";
import {
  transactionSchema,
  updateTransactionSchema,
} from "@/lib/validators/schemas";
import { getTodayWIB } from "@/lib/utils/format";
import type { ActionResult } from "@/features/family/actions";
import type { TransactionAuditLog } from "@/types/database";

export async function createTransactionAction(input: {
  familyId: string;
  jenis: "masuk" | "keluar";
  nominal: number;
  categoryId: string;
  tanggal: string;
  catatan?: string | null;
  fotoStrukPath?: string | null;
  pribadi?: boolean;
  sumberInput?: "manual" | "voice";
  clientMutationId?: string;
}): Promise<ActionResult<{ id: string }>> {
  const startedAt = performance.now();
  const parsed = transactionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data transaksi tidak valid.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sesi berakhir. Silakan masuk lagi." };

  const d = parsed.data;
  const { data, error } = await supabase
    .from("transactions")
    .insert({
      family_id: d.familyId,
      user_id: user.id,
      created_by: user.id,
      jenis: d.jenis,
      nominal: d.nominal,
      category_id: d.categoryId,
      tanggal: d.tanggal,
      catatan: d.catatan || null,
      foto_struk_path: d.fotoStrukPath || null,
      pribadi: d.pribadi,
      sumber_input: input.sumberInput === "voice" ? "voice" : "manual",
      client_mutation_id: d.clientMutationId ?? null,
    })
    .select("id")
    .single();

  if (error || !data) {
    metric("kanthong.transaction.created", 1, {
      outcome: "error",
      jenis: d.jenis,
    });
    return {
      ok: false,
      error: error?.message ?? "Gagal menyimpan transaksi.",
    };
  }

  metric("kanthong.transaction.created", 1, {
    outcome: "success",
    jenis: d.jenis,
  });
  metric(
    "kanthong.transaction.create_ms",
    Math.round(performance.now() - startedAt),
    { outcome: "success" }
  );

  if (d.jenis === "keluar") {
    after(() =>
      checkAndNotifyBudgetThreshold(d.familyId, d.categoryId, d.tanggal)
    );
  }

  revalidatePath("/");
  revalidatePath("/transaksi");
  revalidatePath("/anggaran");
  revalidatePath("/laporan");
  return { ok: true, data: { id: data.id as string } };
}

export async function updateTransactionAction(input: {
  id: string;
  familyId: string;
  jenis: "masuk" | "keluar";
  nominal: number;
  categoryId: string;
  tanggal: string;
  catatan?: string | null;
  fotoStrukPath?: string | null;
  pribadi: boolean;
}): Promise<ActionResult> {
  const parsed = updateTransactionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data transaksi tidak valid.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sesi berakhir." };

  const d = parsed.data;
  const { error } = await supabase
    .from("transactions")
    .update({
      jenis: d.jenis,
      nominal: d.nominal,
      category_id: d.categoryId,
      tanggal: d.tanggal,
      catatan: d.catatan || null,
      foto_struk_path: d.fotoStrukPath || null,
      pribadi: d.pribadi,
      updated_by: user.id,
    })
    .eq("id", d.id)
    .eq("family_id", d.familyId);

  if (error) {
    metric("kanthong.transaction.updated", 1, { outcome: "error" });
    return { ok: false, error: error.message };
  }

  metric("kanthong.transaction.updated", 1, { outcome: "success" });
  if (d.jenis === "keluar") {
    after(() =>
      checkAndNotifyBudgetThreshold(d.familyId, d.categoryId, d.tanggal)
    );
  }
  revalidatePath("/");
  revalidatePath("/transaksi");
  revalidatePath("/anggaran");
  revalidatePath("/laporan");
  return { ok: true };
}

export async function deleteTransactionAction(
  id: string,
  familyId: string
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sesi berakhir." };

  const { data: existing } = await supabase
    .from("transactions")
    .select("foto_struk_path")
    .eq("id", id)
    .eq("family_id", familyId)
    .maybeSingle();

  const { error } = await supabase
    .from("transactions")
    .delete()
    .eq("id", id)
    .eq("family_id", familyId);

  if (error) {
    metric("kanthong.transaction.deleted", 1, { outcome: "error" });
    return { ok: false, error: error.message };
  }

  // Hapus foto struk jika ada
  const receiptPath = existing?.foto_struk_path as string | null | undefined;
  if (receiptPath) {
    try {
      const admin = createAdminClient();
      await admin.storage.from("receipts").remove([receiptPath]);
    } catch {
      // Non-blocking cleanup failure
    }
  }

  metric("kanthong.transaction.deleted", 1, { outcome: "success" });
  revalidatePath("/");
  revalidatePath("/transaksi");
  return { ok: true };
}

export async function getTransactionAuditLogsAction(
  transactionId: string,
  familyId: string
): Promise<ActionResult<TransactionAuditLog[]>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sesi berakhir." };

  const { data, error } = await supabase
    .from("transaction_audit_logs")
    .select("*, changer:profiles!changed_by(nama)")
    .eq("transaction_id", transactionId)
    .eq("family_id", familyId)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) return { ok: false, error: error.message };

  const logs: TransactionAuditLog[] = (data ?? []).map((row) => {
    const r = row as Record<string, unknown>;
    const changer = r.changer as { nama?: string } | null;
    return {
      id: String(r.id),
      transaction_id: String(r.transaction_id),
      family_id: String(r.family_id),
      changed_by: String(r.changed_by),
      action: r.action as "update" | "delete",
      old_data: (r.old_data ?? {}) as Record<string, unknown>,
      new_data: (r.new_data ?? null) as Record<string, unknown> | null,
      created_at: String(r.created_at),
      changer_nama: changer?.nama ?? "Anggota",
    };
  });

  return { ok: true, data: logs };
}

export async function markNoSpendTodayAction(
  familyId: string
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sesi berakhir." };

  const today = getTodayWIB();
  const { error } = await supabase.from("daily_checkins").upsert(
    {
      family_id: familyId,
      user_id: user.id,
      tanggal: today,
      status: "tidak_ada_pengeluaran",
    },
    { onConflict: "family_id,user_id,tanggal" }
  );

  if (error) return { ok: false, error: error.message };
  revalidatePath("/");
  revalidatePath("/status");
  return { ok: true };
}

export async function createScannedTransactionsAction(input: {
  familyId: string;
  tanggal: string;
  fotoStrukPath: string | null;
  pribadi: boolean;
  hasilAi: Record<string, unknown>;
  dikoreksiPengguna: boolean;
  entries: Array<{
    nominal: number;
    categoryId: string;
    catatan: string | null;
  }>;
}): Promise<ActionResult<{ count: number }>> {
  const startedAt = performance.now();

  if (!input.entries || input.entries.length === 0) {
    return { ok: false, error: "Minimal ada 1 transaksi yang disimpan." };
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.tanggal)) {
    return { ok: false, error: "Format tanggal tidak valid." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sesi berakhir. Silakan masuk lagi." };

  const splitGroupId =
    input.entries.length > 1 ? crypto.randomUUID() : null;

  const rows = [];
  for (const entry of input.entries) {
    const parsed = transactionSchema.safeParse({
      familyId: input.familyId,
      jenis: "keluar",
      nominal: Math.round(entry.nominal),
      categoryId: entry.categoryId,
      tanggal: input.tanggal,
      catatan: entry.catatan,
      fotoStrukPath: input.fotoStrukPath,
      pribadi: input.pribadi,
    });
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Data transaksi scan tidak valid.",
      };
    }

    rows.push({
      family_id: input.familyId,
      user_id: user.id,
      created_by: user.id,
      jenis: "keluar" as const,
      nominal: parsed.data.nominal,
      category_id: parsed.data.categoryId,
      tanggal: parsed.data.tanggal,
      catatan: parsed.data.catatan || null,
      foto_struk_path: input.fotoStrukPath,
      pribadi: input.pribadi,
      sumber_input: "scan" as const,
      hasil_ai: input.hasilAi,
      dikoreksi_pengguna: input.dikoreksiPengguna,
      split_group_id: splitGroupId,
      client_mutation_id: crypto.randomUUID(),
    });
  }

  const { error } = await supabase.from("transactions").insert(rows);

  if (error) {
    metric("kanthong.transaction.created", 1, {
      outcome: "error",
      source: "scan",
    });
    return { ok: false, error: error.message };
  }

  metric("kanthong.transaction.created", 1, {
    outcome: "success",
    source: "scan",
    corrected: String(input.dikoreksiPengguna),
    split: String(rows.length > 1),
  });
  metric(
    "kanthong.transaction.create_ms",
    Math.round(performance.now() - startedAt),
    { outcome: "success" }
  );

  const uniqueCatIds = Array.from(new Set(rows.map((r) => r.category_id)));
  after(async () => {
    await Promise.allSettled(
      uniqueCatIds.map((cid) =>
        checkAndNotifyBudgetThreshold(input.familyId, cid, input.tanggal)
      )
    );
  });

  revalidatePath("/");
  revalidatePath("/transaksi");
  revalidatePath("/status");
  revalidatePath("/anggaran");
  revalidatePath("/laporan");
  return { ok: true, data: { count: rows.length } };
}
