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
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/kanthong-logo.png"
            alt="Kanthong — Satu catatan uang untuk seluruh keluarga."
            className="h-24 w-auto max-w-[300px] object-contain"
          />
          <h1 className="sr-only">
            Kanthong — Satu catatan uang untuk seluruh keluarga.
          </h1>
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
