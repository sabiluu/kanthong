import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, Repeat } from "lucide-react";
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

      <Link
        href="/rutin"
        className="flex items-center justify-between gap-3 rounded-3xl border border-[#15803D]/25 bg-white p-4 shadow-2xs transition hover:border-[#15803D]/50 hover:bg-[#FAFAF7]"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#15803D]">
            <Repeat className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-extrabold text-[#1C1917]">
              Transaksi Berulang Otomatis
            </p>
            <p className="text-xs text-[#57534E]">
              Jadwalkan listrik, wifi, SPP, atau gaji agar tercatat otomatis
              setiap pukul 06:00 WIB.
            </p>
          </div>
        </div>
        <ChevronRight className="h-5 w-5 shrink-0 text-[#57534E]" />
      </Link>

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
