import { redirect } from "next/navigation";
import { getActiveFamilyContext } from "@/features/family/queries";
import { getMonthlyReportData } from "@/features/reports/queries";
import { getCurrentMonthWIB } from "@/lib/utils/format";
import { ReportsView } from "@/features/reports/components/reports-view";

export default async function LaporanPage({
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

  const report = await getMonthlyReportData(ctx.family.id, selectedMonth);
  if (!report) redirect("/onboarding");

  return <ReportsView report={report} />;
}
