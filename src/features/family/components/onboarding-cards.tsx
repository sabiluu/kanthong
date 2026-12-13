"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Home, KeyRound, Loader2, ArrowRight, AlertCircle } from "lucide-react";
import { createFamilyAction, joinFamilyAction } from "@/features/family/actions";

export function OnboardingCards({ userName }: { userName: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"create" | "join">("create");
  const [namaKeluarga, setNamaKeluarga] = useState("");
  const [kodeUndangan, setKodeUndangan] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await createFamilyAction(namaKeluarga);
      if (!res.ok) {
        setError(res.error ?? "Gagal membuat keluarga.");
        return;
      }
      router.push("/");
      router.refresh();
    });
  }

  function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await joinFamilyAction(kodeUndangan);
      if (!res.ok) {
        setError(res.error ?? "Kode undangan tidak ditemukan.");
        return;
      }
      router.push("/");
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <div className="text-center">
        <p className="text-sm font-medium text-[#15803D]">
          Selamat datang, {userName}!
        </p>
        <h1 className="mt-1 text-2xl font-extrabold text-[#1C1917]">
          Mulai Grup Keluarga Anda
        </h1>
        <p className="mt-1.5 text-sm text-[#57534E]">
          Buat grup baru sebagai Admin, atau gabung memakai kode undangan dari
          grup WhatsApp keluarga.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#F2F1EB] p-1.5">
        <button
          type="button"
          onClick={() => {
            setMode("create");
            setError(null);
          }}
          className={`flex min-h-12 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition ${
            mode === "create"
              ? "bg-white text-[#15803D] shadow-xs"
              : "text-[#57534E]"
          }`}
        >
          <Home className="h-4 w-4" />
          <span>Buat Grup Baru</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("join");
            setError(null);
          }}
          className={`flex min-h-12 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition ${
            mode === "join"
              ? "bg-white text-[#15803D] shadow-xs"
              : "text-[#57534E]"
          }`}
        >
          <KeyRound className="h-4 w-4" />
          <span>Punya Kode</span>
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#FECACA] bg-[#FEE2E2] p-3.5 text-sm text-[#991B1B]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {mode === "create" ? (
        <form
          onSubmit={handleCreate}
          className="space-y-4 rounded-3xl border border-[#E7E5DF] bg-white p-6 shadow-xs"
        >
          <div>
            <label
              htmlFor="nama-keluarga"
              className="mb-1.5 block text-sm font-semibold text-[#1C1917]"
            >
              Nama Grup Keluarga
            </label>
            <input
              id="nama-keluarga"
              type="text"
              required
              minLength={2}
              maxLength={60}
              value={namaKeluarga}
              onChange={(e) => setNamaKeluarga(e.target.value)}
              placeholder="Contoh: Keluarga Budi Santoso"
              className="min-h-13 w-full rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] px-4 text-base text-[#1C1917] outline-none transition focus:border-[#15803D] focus:bg-white focus:ring-2 focus:ring-[#DCFCE7]"
            />
            <p className="mt-2 text-xs text-[#57534E]">
              22 kategori rumah tangga Indonesia (Belanja Dapur, Listrik, Arisan,
              Gaji, dll.) akan otomatis disiapkan.
            </p>
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-[#15803D] px-5 py-3.5 text-base font-semibold text-white shadow-sm transition hover:bg-[#166534] disabled:opacity-60"
          >
            {isPending ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <>
                <span>Buat Grup Keluarga</span>
                <ArrowRight className="h-5 w-5" />
              </>
            )}
          </button>
        </form>
      ) : (
        <form
          onSubmit={handleJoin}
          className="space-y-4 rounded-3xl border border-[#E7E5DF] bg-white p-6 shadow-xs"
        >
          <div>
            <label
              htmlFor="kode-undangan"
              className="mb-1.5 block text-sm font-semibold text-[#1C1917]"
            >
              Kode Undangan Keluarga
            </label>
            <input
              id="kode-undangan"
              type="text"
              required
              value={kodeUndangan}
              onChange={(e) => setKodeUndangan(e.target.value.toUpperCase())}
              placeholder="Contoh: KNT8H2PQ"
              className="min-h-13 w-full rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] px-4 text-center font-mono text-lg font-bold tracking-widest text-[#1C1917] uppercase outline-none transition focus:border-[#15803D] focus:bg-white focus:ring-2 focus:ring-[#DCFCE7]"
            />
            <p className="mt-2 text-xs text-[#57534E]">
              Minta kode 8 huruf/angka atau link undangan dari Admin keluarga Anda.
            </p>
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-[#15803D] px-5 py-3.5 text-base font-semibold text-white shadow-sm transition hover:bg-[#166534] disabled:opacity-60"
          >
            {isPending ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <>
                <span>Gabung ke Keluarga</span>
                <ArrowRight className="h-5 w-5" />
              </>
            )}
          </button>
        </form>
      )}
    </div>
  );
}
