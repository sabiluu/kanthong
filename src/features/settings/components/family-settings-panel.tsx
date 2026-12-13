"use client";

import { useState, useTransition } from "react";
import {
  Copy,
  Check,
  Share2,
  RefreshCw,
  Shield,
  User,
  LogOut,
  Loader2,
  Trash2,
  AlertCircle,
} from "lucide-react";
import {
  regenerateInviteCodeAction,
  removeMemberAction,
  signOutAction,
  updateFamilyNameAction,
  updateMemberSettingsAction,
  updateProfileAction,
} from "@/features/family/actions";
import { PushNotificationCard } from "@/components/pwa/push-notification-card";
import type { Family, FamilyMember, Profile } from "@/types/database";

interface FamilySettingsPanelProps {
  family: Family;
  members: FamilyMember[];
  currentUserId: string;
  currentProfile: Profile;
  isAdmin: boolean;
}

export function FamilySettingsPanel({
  family,
  members,
  currentUserId,
  currentProfile,
  isAdmin,
}: FamilySettingsPanelProps) {
  const [inviteCode, setInviteCode] = useState(family.kode_undangan);
  const [familyName, setFamilyName] = useState(family.nama_keluarga);
  const [profileName, setProfileName] = useState(currentProfile.nama);
  const [noHp, setNoHp] = useState(currentProfile.no_hp ?? "");
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function getInviteUrl() {
    if (typeof window !== "undefined") {
      return `${window.location.origin}/join/${inviteCode}`;
    }
    return `/join/${inviteCode}`;
  }

  async function handleCopyLink() {
    const url = getInviteUrl();
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setMessage(`Salin link ini: ${url}`);
    }
  }

  function handleShareWhatsApp() {
    const url = getInviteUrl();
    const text = `Halo! Yuk gabung ke catatan keuangan *${familyName}* di Kanthong. Tinggal buka link ini ya:\n${url}\n\n(Kode undangan: ${inviteCode})`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  function handleRegenerateCode() {
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const res = await regenerateInviteCodeAction(family.id);
      if (!res.ok || !res.data) {
        setError(res.error ?? "Gagal mengganti kode undangan.");
        return;
      }
      setInviteCode(res.data.kodeUndangan);
      setMessage("Kode undangan baru berhasil dibuat.");
    });
  }

  function handleSaveFamilyName(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const res = await updateFamilyNameAction(family.id, familyName);
      if (!res.ok) setError(res.error ?? "Gagal mengubah nama keluarga.");
      else setMessage("Nama keluarga disimpan.");
    });
  }

  function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const res = await updateProfileAction({
        nama: profileName,
        noHp,
      });
      if (!res.ok) setError(res.error ?? "Gagal menyimpan profil.");
      else setMessage("Profil berhasil diperbarui.");
    });
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#FECACA] bg-[#FEE2E2] p-3.5 text-sm text-[#991B1B]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {message && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#BBF7D0] bg-[#DCFCE7] p-3.5 text-sm text-[#166534]">
          <Check className="h-4 w-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {/* Undangan WhatsApp Keluarga */}
      <section className="rounded-3xl border border-[#BBF7D0] bg-gradient-to-br from-[#DCFCE7]/70 to-white p-5 shadow-xs">
        <h2 className="text-base font-bold text-[#1C1917]">
          Undang Anggota Keluarga
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
          Bagikan link ini ke grup WhatsApp keluarga. Orang tua dan anggota lain
          tinggal membuka link untuk langsung bergabung.
        </p>

        <div className="mt-4 flex items-center justify-between rounded-2xl border border-[#E7E5DF] bg-white px-4 py-3">
          <div>
            <p className="text-[11px] font-medium text-[#57534E]">
              Kode Undangan
            </p>
            <p className="font-mono text-xl font-extrabold tracking-widest text-[#15803D]">
              {inviteCode}
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={handleRegenerateCode}
              disabled={isPending}
              title="Buat kode baru"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E7E5DF] text-[#57534E] hover:bg-[#FAFAF7]"
            >
              <RefreshCw className={`h-4 w-4 ${isPending ? "animate-spin" : ""}`} />
            </button>
          )}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleShareWhatsApp}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[#15803D] px-4 text-sm font-bold text-white shadow-xs hover:bg-[#166534]"
          >
            <Share2 className="h-4 w-4" />
            <span>Kirim ke WA</span>
          </button>
          <button
            type="button"
            onClick={handleCopyLink}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-[#15803D]/30 bg-white px-4 text-sm font-bold text-[#15803D] hover:bg-[#DCFCE7]/40"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" />
                <span>Tersalin!</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                <span>Salin Link</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* Daftar Anggota Keluarga */}
      <section className="rounded-3xl border border-[#E7E5DF] bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#1C1917]">
              Anggota Keluarga ({members.length})
            </h2>
            <p className="text-xs text-[#57534E]">
              Atur siapa yang menjadi Admin dan siapa yang wajib mencatat harian.
            </p>
          </div>
        </div>

        {isAdmin && (
          <form onSubmit={handleSaveFamilyName} className="mb-4 flex gap-2">
            <input
              type="text"
              value={familyName}
              onChange={(e) => setFamilyName(e.target.value)}
              className="min-h-11 flex-1 rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] px-3.5 text-sm font-semibold outline-none focus:border-[#15803D] focus:bg-white"
            />
            <button
              type="submit"
              disabled={isPending}
              className="rounded-xl bg-[#1C1917] px-4 text-xs font-bold text-white hover:bg-[#292524]"
            >
              Simpan
            </button>
          </form>
        )}

        <div className="divide-y divide-[#F2F1EB]">
          {members.map((m) => {
            const nama = m.profile?.nama ?? "Anggota";
            const isSelf = m.user_id === currentUserId;
            return (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#DCFCE7] text-sm font-extrabold text-[#15803D]">
                    {nama.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#1C1917]">
                      {nama}{" "}
                      {isSelf && (
                        <span className="text-xs font-normal text-[#57534E]">
                          (Anda)
                        </span>
                      )}
                    </p>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          m.peran === "admin"
                            ? "bg-[#DCFCE7] text-[#15803D]"
                            : "bg-[#F2F1EB] text-[#57534E]"
                        }`}
                      >
                        {m.peran === "admin" ? (
                          <Shield className="h-2.5 w-2.5" />
                        ) : (
                          <User className="h-2.5 w-2.5" />
                        )}
                        {m.peran === "admin" ? "Admin" : "Anggota"}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          m.wajib_catat
                            ? "bg-[#FEF3C7] text-[#92400E]"
                            : "bg-[#F2F1EB] text-[#57534E]"
                        }`}
                      >
                        {m.wajib_catat ? "Wajib catat" : "Opsional"}
                      </span>
                    </div>
                  </div>
                </div>

                {isAdmin && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          const res = await updateMemberSettingsAction(
                            family.id,
                            m.id,
                            { wajib_catat: !m.wajib_catat }
                          );
                          if (!res.ok) setError(res.error ?? "Gagal mengubah.");
                        })
                      }
                      className="rounded-lg border border-[#E7E5DF] px-2.5 py-1.5 text-[11px] font-semibold text-[#1C1917] hover:bg-[#FAFAF7]"
                    >
                      {m.wajib_catat ? "Non-wajib" : "Wajibkan"}
                    </button>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          const res = await updateMemberSettingsAction(
                            family.id,
                            m.id,
                            { peran: m.peran === "admin" ? "anggota" : "admin" }
                          );
                          if (!res.ok) setError(res.error ?? "Gagal mengubah peran.");
                        })
                      }
                      className="rounded-lg border border-[#E7E5DF] px-2.5 py-1.5 text-[11px] font-semibold text-[#15803D] hover:bg-[#DCFCE7]/40"
                    >
                      {m.peran === "admin" ? "Jadi Anggota" : "Jadi Admin"}
                    </button>

                    {!isSelf && (
                      <button
                        type="button"
                        disabled={isPending}
                        title="Keluarkan dari keluarga"
                        onClick={() =>
                          startTransition(async () => {
                            const res = await removeMemberAction(family.id, m.id);
                            if (!res.ok) setError(res.error ?? "Gagal mengeluarkan.");
                          })
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[#DC2626] hover:bg-[#FEE2E2]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Notifikasi Pengingat Harian */}
      <PushNotificationCard
        reminderTimeLabel={`${(family.reminder_time || "20:00:00").slice(0, 5)} ${
          family.timezone === "Asia/Makassar"
            ? "WITA"
            : family.timezone === "Asia/Jayapura"
              ? "WIT"
              : "WIB"
        }`}
      />

      {/* Profil Pribadi */}
      <section className="rounded-3xl border border-[#E7E5DF] bg-white p-5 shadow-xs">
        <h2 className="text-base font-bold text-[#1C1917]">
          Profil Saya
        </h2>

        <form onSubmit={handleSaveProfile} className="mt-4 space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#57534E]">
              Nama Panggilan
            </label>
            <input
              type="text"
              required
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] px-3.5 text-sm font-medium outline-none focus:border-[#15803D] focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#57534E]">
              Nomor WhatsApp (opsional)
            </label>
            <input
              type="tel"
              value={noHp}
              onChange={(e) => setNoHp(e.target.value)}
              placeholder="0812xxxxxxxx"
              className="min-h-11 w-full rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] px-3.5 text-sm font-medium outline-none focus:border-[#15803D] focus:bg-white"
            />
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#15803D] px-4 text-sm font-bold text-white hover:bg-[#166534] disabled:opacity-60"
          >
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <span>Simpan Profil</span>
            )}
          </button>
        </form>

        <form action={signOutAction} className="mt-4 border-t border-[#F2F1EB] pt-4">
          <button
            type="submit"
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-[#FECACA] bg-[#FEE2E2]/50 text-sm font-bold text-[#DC2626] hover:bg-[#FEE2E2]"
          >
            <LogOut className="h-4 w-4" />
            <span>Keluar dari Akun</span>
          </button>
        </form>
      </section>
    </div>
  );
}
