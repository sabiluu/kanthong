import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  getActiveFamilyContext,
  getFamilyResources,
} from "@/features/family/queries";
import { getTodayWIB } from "@/lib/utils/format";
import { StatusHariIniView } from "@/features/status/components/status-hari-ini-view";
import type { DailyCheckin } from "@/types/database";

function getLast7DaysWIB(todayStr: string) {
  const [y, m, d] = todayStr.split("-").map(Number);
  const result: Array<{ dateStr: string; shortDay: string; dayNum: string }> = [];
  for (let offset = 6; offset >= 0; offset--) {
    const dt = new Date(y, m - 1, d - offset);
    const dateStr = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(
      2,
      "0"
    )}-${String(dt.getDate()).padStart(2, "0")}`;
    const shortDay = new Intl.DateTimeFormat("id-ID", {
      weekday: "short",
    })
      .format(dt)
      .slice(0, 3);
    result.push({
      dateStr,
      shortDay,
      dayNum: String(dt.getDate()),
    });
  }
  return result;
}

export default async function StatusPage() {
  const ctx = await getActiveFamilyContext();
  if (!ctx) redirect("/login");
  if (!ctx.family || !ctx.membership) redirect("/onboarding");

  const todayStr = getTodayWIB();
  const last7Days = getLast7DaysWIB(todayStr);
  const startDate = last7Days[0].dateStr;

  const [ty, tm, td] = todayStr.split("-").map(Number);
  const todayFullLabel = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(ty, tm - 1, td));

  const supabase = await createClient();
  const [resources, checkinsRes, todayTxRes] = await Promise.all([
    getFamilyResources(ctx.family.id, ctx.userId),
    supabase
      .from("daily_checkins")
      .select("*")
      .eq("family_id", ctx.family.id)
      .gte("tanggal", startDate)
      .lte("tanggal", todayStr),
    supabase
      .from("v_transactions")
      .select("user_id")
      .eq("family_id", ctx.family.id)
      .eq("tanggal", todayStr),
  ]);

  const todayTxCounts: Record<string, number> = {};
  for (const row of todayTxRes.data ?? []) {
    const uid = String(row.user_id);
    todayTxCounts[uid] = (todayTxCounts[uid] ?? 0) + 1;
  }

  return (
    <StatusHariIniView
      family={ctx.family}
      currentUserId={ctx.userId}
      isAdmin={ctx.membership.peran === "admin"}
      todayStr={todayStr}
      todayFullLabel={todayFullLabel}
      last7Days={last7Days}
      members={resources.members}
      todayTxCounts={todayTxCounts}
      weekCheckins={(checkinsRes.data ?? []) as DailyCheckin[]}
    />
  );
}
