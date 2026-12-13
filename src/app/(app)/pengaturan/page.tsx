import { redirect } from "next/navigation";
import {
  getActiveFamilyContext,
  getFamilyResources,
} from "@/features/family/queries";
import { FamilySettingsPanel } from "@/features/settings/components/family-settings-panel";
import { CategoryManager } from "@/features/categories/components/category-manager";

export default async function PengaturanPage() {
  const ctx = await getActiveFamilyContext();
  if (!ctx) redirect("/login");
  if (!ctx.family || !ctx.membership) redirect("/onboarding");

  const { members, categories } = await getFamilyResources(
    ctx.family.id,
    ctx.userId
  );

  const isAdmin = ctx.membership.peran === "admin";

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-[#1C1917]">
          Pengaturan Keluarga
        </h1>
        <p className="text-xs text-[#57534E]">
          Undang anggota lewat WhatsApp, kelola anggota, profil, dan kategori
          keluarga.
        </p>
      </div>

      <FamilySettingsPanel
        family={ctx.family}
        members={members}
        currentUserId={ctx.userId}
        currentProfile={ctx.profile}
        isAdmin={isAdmin}
      />

      <CategoryManager
        familyId={ctx.family.id}
        categories={categories}
        isAdmin={isAdmin}
      />
    </div>
  );
}
