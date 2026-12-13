import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  getActiveFamilyContext,
  getFamilyResources,
} from "@/features/family/queries";
import { getCurrentMonthWIB, getMonthRange } from "@/lib/utils/format";
import { BudgetsView } from "@/features/budgets/components/budgets-view";
import type { BudgetRow } from "@/types/database";

export default async function AnggaranPage({
  searchParams,
}: {
  searchParams: Promise<{ bulan?: string }>;
}) {
  const ctx = await getActiveFamilyContext();
  if (!ctx) redirect("/login");
  if (!ctx.family || !ctx.membership) redirect("/onboarding");

  const params = await searchParams;
  const selectedMonth =
    params.bulan && /^\d{4}-\d{2}$/.test(params.bulan)
      ? params.bulan
      : getCurrentMonthWIB();

  const bulanDate = `${selectedMonth}-01`;
  const { start, end } = getMonthRange(selectedMonth);

  const supabase = await createClient();
  const [resources, budgetsRes, txRes] = await Promise.all([
    getFamilyResources(ctx.family.id, ctx.userId),
    supabase
      .from("budgets")
      .select("*")
      .eq("family_id", ctx.family.id)
      .eq("bulan", bulanDate),
    supabase
      .from("v_transactions")
      .select("category_id, nominal")
      .eq("family_id", ctx.family.id)
      .eq("jenis", "keluar")
      .gte("tanggal", start)
      .lte("tanggal", end),
  ]);

  const spentByCategory: Record<string, number> = {};
  for (const row of txRes.data ?? []) {
    const cid = String(row.category_id);
    spentByCategory[cid] = (spentByCategory[cid] ?? 0) + Number(row.nominal);
  }

  return (
    <BudgetsView
      familyId={ctx.family.id}
      selectedMonth={selectedMonth}
      isAdmin={ctx.membership.peran === "admin"}
      categories={resources.categories}
      budgets={(budgetsRes.data ?? []) as BudgetRow[]}
      spentByCategory={spentByCategory}
    />
  );
}
