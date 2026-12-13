"use server";

import { revalidatePath } from "next/cache";
import { metric } from "@vercel/functions";
import { createClient } from "@/lib/supabase/server";
import { budgetSchema } from "@/lib/validators/schemas";
import type { ActionResult } from "@/features/family/actions";

function nextMonthYm(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  const dt = new Date(y, m, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
}

export async function upsertBudgetAction(input: {
  familyId: string;
  categoryId: string;
  bulan: string;
  batasNominal: number;
}): Promise<ActionResult> {
  const parsed = budgetSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data anggaran tidak valid.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sesi berakhir." };

  const d = parsed.data;
  const bulanDate = `${d.bulan}-01`;

  const { error } = await supabase.from("budgets").upsert(
    {
      family_id: d.familyId,
      category_id: d.categoryId,
      bulan: bulanDate,
      batas_nominal: d.batasNominal,
      // Reset penanda notifikasi jika Admin mengubah batas anggaran
      notified_80_at: null,
      notified_100_at: null,
    },
    { onConflict: "family_id,category_id,bulan" }
  );

  if (error) {
    metric("kanthong.budget.saved", 1, { outcome: "error" });
    return { ok: false, error: error.message };
  }

  metric("kanthong.budget.saved", 1, { outcome: "success" });
  revalidatePath("/anggaran");
  revalidatePath("/laporan");
  return { ok: true };
}

export async function deleteBudgetAction(
  id: string,
  familyId: string
): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("budgets")
    .delete()
    .eq("id", id)
    .eq("family_id", familyId);

  if (error) return { ok: false, error: error.message };

  revalidatePath("/anggaran");
  revalidatePath("/laporan");
  return { ok: true };
}

export async function copyBudgetsToNextMonthAction(
  familyId: string,
  fromYm: string
): Promise<ActionResult<{ targetMonth: string; copiedCount: number }>> {
  if (!/^\d{4}-\d{2}$/.test(fromYm)) {
    return { ok: false, error: "Format bulan asal tidak valid." };
  }

  const supabase = await createClient();
  const fromDate = `${fromYm}-01`;
  const targetYm = nextMonthYm(fromYm);
  const targetDate = `${targetYm}-01`;

  const { data: sourceBudgets, error: readErr } = await supabase
    .from("budgets")
    .select("category_id, batas_nominal")
    .eq("family_id", familyId)
    .eq("bulan", fromDate);

  if (readErr) return { ok: false, error: readErr.message };
  if (!sourceBudgets || sourceBudgets.length === 0) {
    return {
      ok: false,
      error: "Belum ada anggaran di bulan ini untuk disalin.",
    };
  }

  const rows = sourceBudgets.map((b) => ({
    family_id: familyId,
    category_id: b.category_id,
    bulan: targetDate,
    batas_nominal: Number(b.batas_nominal),
  }));

  const { data: inserted, error: insertErr } = await supabase
    .from("budgets")
    .upsert(rows, {
      onConflict: "family_id,category_id,bulan",
      ignoreDuplicates: true,
    })
    .select("id");

  if (insertErr) return { ok: false, error: insertErr.message };

  metric("kanthong.budget.copied_next_month", inserted?.length ?? 0, {
    outcome: "success",
  });
  revalidatePath("/anggaran");
  return {
    ok: true,
    data: { targetMonth: targetYm, copiedCount: inserted?.length ?? 0 },
  };
}
