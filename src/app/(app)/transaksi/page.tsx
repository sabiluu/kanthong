import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  getActiveFamilyContext,
  getFamilyResources,
} from "@/features/family/queries";
import { TransactionListClient } from "@/features/transactions/components/transaction-list-client";
import type { TransactionRow } from "@/types/database";

export default async function TransaksiPage() {
  const ctx = await getActiveFamilyContext();
  if (!ctx) redirect("/login");
  if (!ctx.family || !ctx.membership) redirect("/onboarding");

  const supabase = await createClient();
  const [resources, txRes] = await Promise.all([
    getFamilyResources(ctx.family.id, ctx.userId),
    supabase
      .from("v_transactions")
      .select("*")
      .eq("family_id", ctx.family.id)
      .order("tanggal", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(500),
  ]);

  return (
    <TransactionListClient
      familyId={ctx.family.id}
      currentUserId={ctx.userId}
      isAdmin={ctx.membership.peran === "admin"}
      transactions={(txRes.data ?? []) as TransactionRow[]}
      categories={resources.categories}
      members={resources.members}
      usageCount={resources.usageCount}
    />
  );
}
