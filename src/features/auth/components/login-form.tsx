"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Mail,
  Lock,
  User,
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertCircle,
  PlayCircle,
  Eye,
  EyeOff,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface LoginFormProps {
  nextPath?: string;
  initialError?: string;
  googleEnabled?: boolean;
}

type Mode = "login" | "register" | "magic";

export function LoginForm({
  nextPath = "/",
  initialError,
  googleEnabled = false,
}: LoginFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [nama, setNama] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [notice, setNotice] = useState<string | null>(null);

  const safeNext =
    nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/";

  async function handleGoogleLogin() {
    setError(null);
    setNotice(null);
    setLoadingAction("google");
    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });
      if (authError) {
        setError(authError.message);
        setLoadingAction(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal terhubung ke Google.");
      setLoadingAction(null);
    }
  }

  async function handleDemoLogin() {
    setError(null);
    setNotice(null);
    setLoadingAction("demo");
    try {
      const res = await fetch("/api/auth/demo", { method: "POST" });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Gagal masuk ke akun demo.");
        setLoadingAction(null);
        return;
      }
      router.push(safeNext);
      router.refresh();
    } catch {
      setError("Koneksi gagal saat membuka akun demo.");
      setLoadingAction(null);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || password.length < 6) {
      setError("Masukkan email dan kata sandi minimal 6 karakter.");
      return;
    }

    setError(null);
    setNotice(null);
    setLoadingAction("login");
    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (signInError) {
        setError(
          "Email atau kata sandi belum cocok. Jika belum punya akun, pilih tab Daftar Baru."
        );
        setLoadingAction(null);
        return;
      }

      router.push(safeNext);
      router.refresh();
    } catch {
      setError("Gagal terhubung ke server autentikasi.");
      setLoadingAction(null);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    if (nama.trim().length < 2) {
      setError("Masukkan nama panggilan Anda (minimal 2 karakter).");
      return;
    }
    if (!email.trim() || password.length < 6) {
      setError("Masukkan email valid dan kata sandi minimal 6 karakter.");
      return;
    }

    setError(null);
    setNotice(null);
    setLoadingAction("register");
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nama: nama.trim(),
          email: email.trim().toLowerCase(),
          password,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Gagal mendaftar akun baru.");
        setLoadingAction(null);
        return;
      }

      router.push(safeNext);
      router.refresh();
    } catch {
      setError("Gagal terhubung ke server pendaftaran.");
      setLoadingAction(null);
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
    setLoadingAction("magic");
    try {
      const supabase = createClient();
      const emailRedirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: email.trim().toLowerCase(),
        options: { emailRedirectTo },
      });
      if (otpError) {
        setError(
          otpError.message.toLowerCase().includes("rate limit")
            ? "Batas pengiriman email sementara tercapai. Gunakan tab Masuk atau Daftar Baru dengan kata sandi agar langsung bisa masuk."
            : otpError.message
        );
      } else {
        setNotice(
          `Tautan masuk sekali klik sudah dikirim ke ${email.trim()}. Cek kotak masuk atau folder spam Anda.`
        );
      }
    } catch {
      setError("Gagal mengirim tautan masuk ke email.");
    } finally {
      setLoadingAction(null);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-[#1C1917]">
          {mode === "register"
            ? "Buat Akun Kanthong"
            : mode === "magic"
              ? "Masuk Tanpa Kata Sandi"
              : "Masuk ke Kanthong"}
        </h2>
        <p className="mt-0.5 text-sm text-[#57534E]">
          {mode === "register"
            ? "Daftar instan dalam 10 detik, langsung bisa buat atau gabung grup keluarga."
            : mode === "magic"
              ? "Kami akan mengirimkan tautan masuk sekali klik ke email Anda."
              : "Masuk dengan akun Anda atau coba akun demo keluarga langsung."}
        </p>
      </div>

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

      {/* Tombol Google OAuth — otomatis muncul jika aktif di Supabase Dashboard */}
      {googleEnabled && (
        <>
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loadingAction !== null}
            className="flex min-h-13 w-full items-center justify-center gap-3 rounded-2xl border border-[#E7E5DF] bg-white px-5 py-3 text-sm font-bold text-[#1C1917] shadow-2xs transition hover:bg-[#FAFAF7] active:scale-[0.99] disabled:opacity-60"
          >
            {loadingAction === "google" ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <svg className="h-5 w-5" viewBox="0 0 24 24">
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

          <div className="relative flex items-center">
            <div className="flex-grow border-t border-[#E7E5DF]" />
            <span className="mx-3 shrink-0 text-xs font-medium text-[#57534E]">
              atau dengan email
            </span>
            <div className="flex-grow border-t border-[#E7E5DF]" />
          </div>
        </>
      )}

      {/* Switcher Masuk vs Daftar Baru */}
      <div className="grid grid-cols-2 rounded-xl bg-[#F2F1EB] p-1 text-sm font-bold">
        <button
          type="button"
          onClick={() => {
            setMode("login");
            setError(null);
            setNotice(null);
          }}
          className={`rounded-lg py-2 transition ${
            mode === "login"
              ? "bg-white text-[#15803D] shadow-2xs"
              : "text-[#57534E] hover:text-[#1C1917]"
          }`}
        >
          Masuk
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("register");
            setError(null);
            setNotice(null);
          }}
          className={`rounded-lg py-2 transition ${
            mode === "register"
              ? "bg-white text-[#15803D] shadow-2xs"
              : "text-[#57534E] hover:text-[#1C1917]"
          }`}
        >
          Daftar Baru
        </button>
      </div>

      {mode === "magic" ? (
        <form onSubmit={handleMagicLink} className="space-y-3.5">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-[#1C1917]">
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
                className="min-h-12 w-full rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] pr-4 pl-10 text-base text-[#1C1917] outline-none transition focus:border-[#15803D] focus:bg-white focus:ring-2 focus:ring-[#DCFCE7]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loadingAction !== null}
            className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-[#15803D] px-4 py-3 text-base font-bold text-white shadow-sm transition hover:bg-[#166534] disabled:opacity-60"
          >
            {loadingAction === "magic" ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Sparkles className="h-5 w-5" />
            )}
            <span>Kirim Tautan Masuk</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError(null);
              setNotice(null);
            }}
            className="w-full text-center text-xs font-semibold text-[#57534E] hover:text-[#15803D]"
          >
            ← Kembali ke masuk dengan kata sandi
          </button>
        </form>
      ) : (
        <form
          onSubmit={mode === "register" ? handleRegister : handleLogin}
          className="space-y-3.5"
        >
          {mode === "register" && (
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-[#1C1917]">
                Nama Panggilan
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#57534E]" />
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="Contoh: Ibu Sari, Pak Budi, Raka"
                  className="min-h-12 w-full rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] pr-4 pl-10 text-base text-[#1C1917] outline-none transition focus:border-[#15803D] focus:bg-white focus:ring-2 focus:ring-[#DCFCE7]"
                />
              </div>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-[#1C1917]">
              Alamat Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#57534E]" />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@contoh.com"
                className="min-h-12 w-full rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] pr-4 pl-10 text-base text-[#1C1917] outline-none transition focus:border-[#15803D] focus:bg-white focus:ring-2 focus:ring-[#DCFCE7]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-[#1C1917]">
              Kata Sandi
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#57534E]" />
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                autoComplete={
                  mode === "register" ? "new-password" : "current-password"
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="min-h-12 w-full rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] pr-11 pl-10 text-base text-[#1C1917] outline-none transition focus:border-[#15803D] focus:bg-white focus:ring-2 focus:ring-[#DCFCE7]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Sembunyikan sandi" : "Lihat sandi"}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-[#57534E] hover:text-[#1C1917]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loadingAction !== null}
            className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-[#15803D] px-5 py-3 text-base font-bold text-white shadow-sm transition hover:bg-[#166534] active:scale-[0.99] disabled:opacity-60"
          >
            {(loadingAction === "login" || loadingAction === "register") && (
              <Loader2 className="h-5 w-5 animate-spin" />
            )}
            <span>
              {mode === "register" ? "Daftar & Langsung Masuk" : "Masuk"}
            </span>
          </button>

          <div className="text-center">
            <button
              type="button"
              onClick={() => {
                setMode("magic");
                setError(null);
                setNotice(null);
              }}
              className="text-xs font-semibold text-[#57534E] underline-offset-2 hover:text-[#15803D] hover:underline"
            >
              Atau masuk lewat link email (Magic Link)
            </button>
          </div>
        </form>
      )}

      {/* 1-Klik Akun Demo Keluarga (untuk Review Portofolio) */}
      <div className="border-t border-[#F2F1EB] pt-4">
        <button
          type="button"
          onClick={handleDemoLogin}
          disabled={loadingAction !== null}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-[#15803D]/30 bg-[#DCFCE7]/50 px-4 py-3 text-sm font-bold text-[#15803D] transition hover:bg-[#DCFCE7] active:scale-[0.99] disabled:opacity-60"
        >
          {loadingAction === "demo" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <PlayCircle className="h-4 w-4" />
          )}
          <span>Coba Akun Demo Keluarga (Tanpa Daftar)</span>
        </button>
        <p className="mt-1.5 text-center text-[11px] text-[#57534E]">
          Langsung masuk ke sandbox <strong>Keluarga Budi Santoso</strong>{" "}
          dengan data transaksi &amp; grafik siap pakai.
        </p>
      </div>
    </div>
  );
}
