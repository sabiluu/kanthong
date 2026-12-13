import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  getActiveFamilyContext,
  getFamilyResources,
} from "@/features/family/queries";
import {
  getCurrentMonthWIB,
  getLastNMonths,
  getMonthRange,
  getTodayWIB,
} from "@/lib/utils/format";
import { DashboardView } from "@/features/dashboard/components/dashboard-view";
import type { DailyCheckin, TransactionRow } from "@/types/database";

export default async function HomePage({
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

  const { start, end } = getMonthRange(selectedMonth);
  const lastSixMonths = getLastNMonths(selectedMonth, 6);
  const sixMonthStart = `${lastSixMonths[0]}-01`;
  const today = getTodayWIB();

  const supabase = await createClient();

  const [resources, monthTxRes, sixMonthRes, checkinsRes] = await Promise.all([
    getFamilyResources(ctx.family.id, ctx.userId),
    supabase
      .from("v_transactions")
      .select("*")
      .eq("family_id", ctx.family.id)
      .gte("tanggal", start)
      .lte("tanggal", end)
      .order("tanggal", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("v_transactions")
      .select("tanggal, jenis, nominal, user_id")
      .eq("family_id", ctx.family.id)
      .gte("tanggal", sixMonthStart)
      .lte("tanggal", end),
    supabase
      .from("daily_checkins")
      .select("*")
      .eq("family_id", ctx.family.id)
      .eq("tanggal", today),
  ]);

  return (
    <DashboardView
      family={ctx.family}
      currentUserId={ctx.userId}
      isAdmin={ctx.membership.peran === "admin"}
      selectedMonth={selectedMonth}
      members={resources.members}
      categories={resources.categories}
      usageCount={resources.usageCount}
      monthTransactions={(monthTxRes.data ?? []) as TransactionRow[]}
      sixMonthTransactions={
        (sixMonthRes.data ?? []) as Array<{
          tanggal: string;
          jenis: "masuk" | "keluar";
          nominal: number;
          user_id: string;
        }>
      }
      lastSixMonths={lastSixMonths}
      todayCheckins={(checkinsRes.data ?? []) as DailyCheckin[]}
    />
  );
}
