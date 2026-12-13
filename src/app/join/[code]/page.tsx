import Link from "next/link";
import { Wallet, AlertCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { JoinFamilyCard } from "@/features/family/components/join-family-card";

export default async function JoinFamilyPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const normalizedCode = decodeURIComponent(code).trim().toUpperCase();

  const supabase = await createClient();
  const [inviteRes, userRes] = await Promise.all([
    supabase.rpc("get_family_by_invite_code", { invite_code: normalizedCode }),
    supabase.auth.getUser(),
  ]);

  const preview = (
    inviteRes.data as Array<{
      id: string;
      nama_keluarga: string;
      member_count: number;
    }> | null
  )?.[0];

  const user = userRes.data.user;
  let alreadyMember = false;

  if (user && preview) {
    const { data: existing } = await supabase
      .from("family_members")
      .select("id")
      .eq("family_id", preview.id)
      .eq("user_id", user.id)
      .maybeSingle();
    alreadyMember = Boolean(existing);
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-[#FAFAF7] px-4 py-8">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-center gap-2.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#15803D] text-white">
            <Wallet className="h-5 w-5" />
          </div>
          <span className="text-xl font-extrabold text-[#1C1917]">Kanthong</span>
        </div>

        {!preview ? (
          <div className="rounded-3xl border border-[#E7E5DF] bg-white p-6 text-center shadow-xs">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FEE2E2] text-[#DC2626]">
              <AlertCircle className="h-7 w-7" />
            </div>
            <h1 className="text-lg font-bold text-[#1C1917]">
              Link Undangan Tidak Ditemukan
            </h1>
            <p className="mt-1.5 text-sm text-[#57534E]">
              Kode <strong className="font-mono">{normalizedCode}</strong> mungkin
              salah ketik atau sudah diganti oleh Admin keluarga.
            </p>
            <Link
              href="/"
              className="mt-5 inline-flex min-h-12 items-center justify-center rounded-2xl bg-[#15803D] px-6 text-sm font-semibold text-white hover:bg-[#166534]"
            >
              Kembali ke Beranda
            </Link>
          </div>
        ) : (
          <JoinFamilyCard
            code={normalizedCode}
            familyName={preview.nama_keluarga}
            memberCount={Number(preview.member_count ?? 1)}
            isLoggedIn={Boolean(user)}
            alreadyMember={alreadyMember}
          />
        )}
      </div>
    </main>
  );
}
