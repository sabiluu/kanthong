"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Mail, Lock, Sparkles, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface LoginFormProps {
  nextPath?: string;
  initialError?: string;
}

type AuthTab = "magic" | "password";

export function LoginForm({ nextPath = "/", initialError }: LoginFormProps) {
  const router = useRouter();
  const [tab, setTab] = useState<AuthTab>("magic");
  const [isRegister, setIsRegister] = useState(false);
  const [nama, setNama] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loadingProvider, setLoadingProvider] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [notice, setNotice] = useState<string | null>(null);

  const safeNext = nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/";

  async function handleGoogleLogin() {
    setError(null);
    setNotice(null);
    setLoadingProvider("google");
    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });
      if (authError) {
        setError(
          authError.message.includes("provider is not enabled")
            ? "Login Google belum diaktifkan di Supabase Dashboard. Gunakan Email di bawah atau aktifkan Google Provider terlebih dahulu."
            : authError.message
        );
        setLoadingProvider(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal terhubung ke Google.");
      setLoadingProvider(null);
    }
  }

  async function handleMagicLink(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) {
      setError("Masukkan alamat email terlebih dahulu.");
      return;
    }
    setError(null);
    setNotice(null);
    setLoadingProvider("magic");
    try {
      const supabase = createClient();
      const emailRedirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo,
          data: nama.trim() ? { full_name: nama.trim() } : undefined,
        },
      });
      if (otpError) {
        setError(otpError.message);
      } else {
        setNotice(
          `Tautan masuk sekali klik sudah dikirim ke ${email.trim()}. Buka email Anda lalu ketuk tautannya.`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim tautan masuk.");
    } finally {
      setLoadingProvider(null);
    }
  }

  async function handlePasswordAuth(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || password.length < 6) {
      setError("Masukkan email dan kata sandi minimal 6 karakter.");
      return;
    }
    setError(null);
    setNotice(null);
    setLoadingProvider("password");
    try {
      const supabase = createClient();
      if (isRegister) {
        if (nama.trim().length < 2) {
          setError("Masukkan nama panggilan Anda (mis. Ibu Sari / Raka).");
          setLoadingProvider(null);
          return;
        }
        const emailRedirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo,
            data: { full_name: nama.trim() },
          },
        });
        if (signUpError) {
          setError(signUpError.message);
        } else if (data.session) {
          router.push(safeNext);
          router.refresh();
        } else {
          setNotice(
            "Akun dibuat! Cek kotak masuk email Anda untuk konfirmasi sebelum masuk."
          );
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) {
          setError("Email atau kata sandi kurang tepat. Silakan periksa kembali.");
        } else {
          router.push(safeNext);
          router.refresh();
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoadingProvider(null);
    }
  }

  return (
    <div className="space-y-5">
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-[#FECACA] bg-[#FEE2E2] p-3.5 text-sm text-[#991B1B]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-[#BBF7D0] bg-[#DCFCE7] p-3.5 text-sm text-[#166534]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Tombol utama Google OAuth (1 ketuk di HP Android) */}
      <button
        type="button"
        onClick={handleGoogleLogin}
        disabled={loadingProvider !== null}
        className="flex min-h-14 w-full items-center justify-center gap-3 rounded-2xl bg-[#15803D] px-5 py-3.5 text-base font-semibold text-white shadow-sm transition hover:bg-[#166534] active:scale-[0.99] disabled:opacity-60"
      >
        {loadingProvider === "google" ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : (
          <svg className="h-5 w-5 rounded-full bg-white p-0.5" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
            />
          </svg>
        )}
        <span>Lanjutkan dengan Google</span>
      </button>

      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-[#E7E5DF]" />
        <span className="mx-3 shrink-0 text-xs font-medium text-[#57534E]">
          atau pakai email
        </span>
        <div className="flex-grow border-t border-[#E7E5DF]" />
      </div>

      {/* Switcher Magic Link vs Kata Sandi */}
      <div className="grid grid-cols-2 rounded-xl bg-[#F2F1EB] p-1 text-sm font-medium">
        <button
          type="button"
          onClick={() => {
            setTab("magic");
            setError(null);
            setNotice(null);
          }}
          className={`rounded-lg py-2 transition ${
            tab === "magic"
              ? "bg-white text-[#1C1917] shadow-xs"
              : "text-[#57534E] hover:text-[#1C1917]"
          }`}
        >
          Link Sekali Klik
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("password");
            setError(null);
            setNotice(null);
          }}
          className={`rounded-lg py-2 transition ${
            tab === "password"
              ? "bg-white text-[#1C1917] shadow-xs"
              : "text-[#57534E] hover:text-[#1C1917]"
          }`}
        >
          Email & Sandi
        </button>
      </div>

      {tab === "magic" ? (
        <form onSubmit={handleMagicLink} className="space-y-3.5">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#1C1917]">
              Alamat Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#57534E]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ibu@contoh.com"
                className="min-h-12 w-full rounded-xl border border-[#E7E5DF] bg-white pr-4 pl-10 text-base text-[#1C1917] outline-none transition focus:border-[#15803D] focus:ring-2 focus:ring-[#DCFCE7]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loadingProvider !== null}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-[#15803D] bg-[#DCFCE7]/60 px-4 py-3 text-sm font-semibold text-[#15803D] transition hover:bg-[#DCFCE7] disabled:opacity-60"
          >
            {loadingProvider === "magic" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span>Kirim Tautan Masuk ke Email</span>
          </button>
        </form>
      ) : (
        <form onSubmit={handlePasswordAuth} className="space-y-3.5">
          {isRegister && (
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#1C1917]">
                Nama Panggilan
              </label>
              <input
                type="text"
                required
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="Contoh: Ibu Sari, Pak Budi, Raka"
                className="min-h-12 w-full rounded-xl border border-[#E7E5DF] bg-white px-4 text-base text-[#1C1917] outline-none transition focus:border-[#15803D] focus:ring-2 focus:ring-[#DCFCE7]"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#1C1917]">
              Alamat Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#57534E]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@contoh.com"
                className="min-h-12 w-full rounded-xl border border-[#E7E5DF] bg-white pr-4 pl-10 text-base text-[#1C1917] outline-none transition focus:border-[#15803D] focus:ring-2 focus:ring-[#DCFCE7]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#1C1917]">
              Kata Sandi
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#57534E]" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="min-h-12 w-full rounded-xl border border-[#E7E5DF] bg-white pr-4 pl-10 text-base text-[#1C1917] outline-none transition focus:border-[#15803D] focus:ring-2 focus:ring-[#DCFCE7]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loadingProvider !== null}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1C1917] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#292524] disabled:opacity-60"
          >
            {loadingProvider === "password" && (
              <Loader2 className="h-4 w-4 animate-spin" />
            )}
            <span>{isRegister ? "Daftar Akun Baru" : "Masuk dengan Email"}</span>
          </button>

          <p className="text-center text-sm text-[#57534E]">
            {isRegister ? "Sudah punya akun?" : "Belum punya akun?"}{" "}
            <button
              type="button"
              onClick={() => {
                setIsRegister((v) => !v);
                setError(null);
              }}
              className="font-semibold text-[#15803D] underline-offset-2 hover:underline"
            >
              {isRegister ? "Masuk di sini" : "Daftar gratis"}
            </button>
          </p>
        </form>
      )}
    </div>
  );
}
