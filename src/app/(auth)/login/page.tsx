import { Wallet } from "lucide-react";
import { LoginForm } from "@/features/auth/components/login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-[#FAFAF7] px-4 py-8">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-3xl bg-[#15803D] text-white shadow-md shadow-[#15803D]/20">
            <Wallet className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#1C1917]">
            Kanthong
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Satu catatan uang untuk seluruh keluarga.
          </p>
        </div>

        <section className="rounded-3xl border border-[#E7E5DF] bg-white p-6 shadow-xs">
          <h2 className="mb-1 text-lg font-bold text-[#1C1917]">
            Masuk ke Kanthong
          </h2>
          <p className="mb-5 text-sm text-[#57534E]">
            Gunakan akun Google atau email untuk mulai mencatat keuangan keluarga.
          </p>
          <LoginForm nextPath={params.next} initialError={params.error} />
        </section>

        <p className="px-4 text-center text-xs leading-relaxed text-[#57534E]">
          Data keluarga Anda tersimpan aman dan hanya bisa diakses oleh anggota
          grup keluarga yang sama.
        </p>
      </div>
    </main>
  );
}
