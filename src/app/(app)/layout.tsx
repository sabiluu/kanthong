import { redirect } from "next/navigation";
import {
  getActiveFamilyContext,
  getFamilyResources,
} from "@/features/family/queries";
import { AppShell } from "@/components/layout/app-shell";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getActiveFamilyContext();
  if (!ctx) redirect("/login");
  if (!ctx.family || !ctx.membership) redirect("/onboarding");

  const { categories, usageCount } = await getFamilyResources(
    ctx.family.id,
    ctx.userId
  );

  return (
    <AppShell
      family={ctx.family}
      profile={ctx.profile}
      categories={categories}
      usageCount={usageCount}
    >
      {children}
    </AppShell>
  );
}
