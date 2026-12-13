import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { getActiveFamilyContext } from "@/features/family/queries";
import { OnboardingCards } from "@/features/family/components/onboarding-cards";
import { signOutAction } from "@/features/family/actions";

export default async function OnboardingPage() {
  const ctx = await getActiveFamilyContext();
  if (!ctx) redirect("/login");
  if (ctx.family) redirect("/");

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-[#FAFAF7] px-4 py-8">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/kanthong-icon.png"
              alt="Logo Kanthong"
              className="h-10 w-10 rounded-2xl shadow-2xs"
            />
            <span className="text-lg font-extrabold text-[#104C2E]">
              Kanthong
            </span>
          </div>
          <form action={signOutAction}>
            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#57534E] hover:bg-[#F2F1EB] hover:text-[#1C1917]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Keluar</span>
            </button>
          </form>
        </div>

        <OnboardingCards userName={ctx.profile.nama} />
      </div>
    </main>
  );
}
