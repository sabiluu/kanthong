import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  getActiveFamilyContext,
  getFamilyResources,
} from "@/features/family/queries";
import { RecurringView } from "@/features/recurring/components/recurring-view";
import type { RecurringTransactionRow } from "@/types/database";

export default async function RutinPage() {
  const ctx = await getActiveFamilyContext();
  if (!ctx) redirect("/login");
  if (!ctx.family || !ctx.membership) redirect("/onboarding");

  const supabase = await createClient();
  const [resources, recurringRes] = await Promise.all([
    getFamilyResources(ctx.family.id, ctx.userId),
    supabase
      .from("recurring_transactions")
      .select("*")
      .eq("family_id", ctx.family.id)
      .order("aktif", { ascending: false })
      .order("tanggal_berikutnya", { ascending: true }),
  ]);

  return (
    <RecurringView
      familyId={ctx.family.id}
      currentUserId={ctx.userId}
      isAdmin={ctx.membership.peran === "admin"}
      items={(recurringRes.data ?? []) as RecurringTransactionRow[]}
      categories={resources.categories}
      members={resources.members}
    />
  );
}
