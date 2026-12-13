import { Wallet } from "lucide-react";
import { LoginForm } from "@/features/auth/components/login-form";

async function isGoogleProviderEnabled(): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !anonKey) return false;

  try {
    const res = await fetch(`${url}/auth/v1/settings`, {
      headers: { apikey: anonKey },
      next: { revalidate: 60 },
    });
    if (!res.ok) return false;
    const data = (await res.json()) as {
      external?: { google?: boolean };
    };
    return Boolean(data.external?.google);
  } catch {
    return false;
  }
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const [params, googleEnabled] = await Promise.all([
    searchParams,
    isGoogleProviderEnabled(),
  ]);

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
          <LoginForm
            nextPath={params.next}
            initialError={params.error}
            googleEnabled={googleEnabled}
          />
        </section>

        <p className="px-4 text-center text-xs leading-relaxed text-[#57534E]">
          Data keluarga Anda tersimpan aman dengan Row Level Security dan hanya
          bisa diakses oleh anggota grup keluarga yang sama.
        </p>
      </div>
    </main>
  );
}
