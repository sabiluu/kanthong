"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Users, Loader2, CheckCircle2, Smartphone, AlertCircle } from "lucide-react";
import { joinFamilyAction } from "@/features/family/actions";

interface JoinFamilyCardProps {
  code: string;
  familyName: string;
  memberCount: number;
  isLoggedIn: boolean;
  alreadyMember: boolean;
}

export function JoinFamilyCard({
  code,
  familyName,
  memberCount,
  isLoggedIn,
  alreadyMember,
}: JoinFamilyCardProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleJoin() {
    setError(null);
    startTransition(async () => {
      const res = await joinFamilyAction(code);
      if (!res.ok) {
        setError(res.error ?? "Gagal bergabung ke grup keluarga.");
        return;
      }
      router.push("/");
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-[#E7E5DF] bg-white p-6 text-center shadow-xs">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-[#DCFCE7] text-[#15803D]">
          <Users className="h-8 w-8" />
        </div>

        <p className="text-sm font-semibold text-[#15803D]">Undangan Keluarga</p>
        <h1 className="mt-1 text-2xl font-extrabold text-[#1C1917]">
          {familyName}
        </h1>
        <p className="mt-2 text-sm text-[#57534E]">
          Anda diundang untuk ikut mencatat pemasukan dan pengeluaran keluarga di
          satu tempat.
        </p>

        <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#FAFAF7] px-4 py-1.5 text-xs font-semibold text-[#57534E] ring-1 ring-[#E7E5DF]">
          <Users className="h-3.5 w-3.5 text-[#15803D]" />
          <span>{memberCount} anggota sudah bergabung</span>
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-2xl border border-[#FECACA] bg-[#FEE2E2] p-3 text-left text-sm text-[#991B1B]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-6 space-y-3">
          {!isLoggedIn ? (
            <Link
              href={`/login?next=${encodeURIComponent(`/join/${code}`)}`}
              className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#15803D] px-5 py-3.5 text-base font-bold text-white shadow-sm transition hover:bg-[#166534]"
            >
              <span>Masuk & Gabung ke Keluarga</span>
            </Link>
          ) : alreadyMember ? (
            <Link
              href="/"
              className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#15803D] px-5 py-3.5 text-base font-bold text-white shadow-sm transition hover:bg-[#166534]"
            >
              <CheckCircle2 className="h-5 w-5" />
              <span>Anda Sudah Anggota · Buka Kanthong</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={handleJoin}
              disabled={isPending}
              className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#15803D] px-5 py-3.5 text-base font-bold text-white shadow-sm transition hover:bg-[#166534] disabled:opacity-60"
            >
              {isPending ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <span>Gabung ke {familyName}</span>
              )}
            </button>
          )}
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-[#BBF7D0] bg-[#DCFCE7]/50 p-4 text-sm text-[#166534]">
        <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-[#15803D]" />
        <p className="leading-relaxed">
          <strong>Tips untuk Orang Tua:</strong> Setelah masuk, pasang Kanthong ke
          layar utama HP (menu browser → <em>Tambahkan ke layar utama</em>) agar
          langsung terbuka seperti aplikasi biasa.
        </p>
      </div>
    </div>
  );
}
