"use client";

import { useState, useTransition } from "react";
import {
  CheckCircle2,
  Clock,
  BellRing,
  Share2,
  Loader2,
  CalendarDays,
  Settings2,
  Check,
  AlertCircle,
} from "lucide-react";
import { markNoSpendTodayAction } from "@/features/transactions/actions";
import { updateFamilyReminderSettingsAction } from "@/features/family/actions";
import { PushNotificationCard } from "@/components/pwa/push-notification-card";
import type { DailyCheckin, Family, FamilyMember } from "@/types/database";

interface StatusHariIniViewProps {
  family: Family;
  currentUserId: string;
  isAdmin: boolean;
  todayStr: string;
  todayFullLabel: string;
  last7Days: Array<{ dateStr: string; shortDay: string; dayNum: string }>;
  members: FamilyMember[];
  todayTxCounts: Record<string, number>;
  weekCheckins: DailyCheckin[];
}

function formatTzShort(tz: string): string {
  if (tz === "Asia/Makassar") return "WITA";
  if (tz === "Asia/Jayapura") return "WIT";
  return "WIB";
}

export function StatusHariIniView({
  family,
  currentUserId,
  isAdmin,
  todayStr,
  todayFullLabel,
  last7Days,
  members,
  todayTxCounts,
  weekCheckins,
}: StatusHariIniViewProps) {
  const [nudgeLoadingId, setNudgeLoadingId] = useState<string | null>(null);
  const [nudgeFeedback, setNudgeFeedback] = useState<
    Record<string, { text: string; needsWa?: boolean }>
  >({});
  const [showSettings, setShowSettings] = useState(false);
  const [reminderTime, setReminderTime] = useState(
    (family.reminder_time || "20:00:00").slice(0, 5)
  );
  const [timezone, setTimezone] = useState(family.timezone || "Asia/Jakarta");
  const [dailyScanLimit, setDailyScanLimit] = useState(
    family.daily_scan_limit || 20
  );
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);
  const [settingsErr, setSettingsErr] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const wajibMembers = members.filter((m) => m.wajib_catat);
  const optionalMembers = members.filter((m) => !m.wajib_catat);

  // Map checkins by `${user_id}_${tanggal}`
  const checkinMap = new Map<string, DailyCheckin>();
  for (const c of weekCheckins) {
    checkinMap.set(`${c.user_id}_${c.tanggal}`, c);
  }

  const reportedCount = wajibMembers.filter((m) =>
    checkinMap.has(`${m.user_id}_${todayStr}`)
  ).length;
  const totalWajib = wajibMembers.length;
  const progressPct =
    totalWajib > 0 ? Math.round((reportedCount / totalWajib) * 100) : 100;

  const myTodayCheckin = checkinMap.get(`${currentUserId}_${todayStr}`);
  const unreportedNames = wajibMembers
    .filter((m) => !checkinMap.has(`${m.user_id}_${todayStr}`))
    .map((m) => m.profile?.nama ?? "Anggota");

  const reminderLabel = `${reminderTime} ${formatTzShort(timezone)}`;

  function handleNoSpendToday() {
    startTransition(async () => {
      await markNoSpendTodayAction(family.id);
    });
  }

  async function handleNudgeMember(targetUserId: string, nama: string) {
    setNudgeLoadingId(targetUserId);
    try {
      const res = await fetch("/api/push/nudge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ familyId: family.id, targetUserId }),
      });
      const json = (await res.json()) as {
        sentCount?: number;
        noSubscription?: boolean;
        error?: string;
      };
      if (!res.ok) {
        setNudgeFeedback((prev) => ({
          ...prev,
          [targetUserId]: { text: json.error ?? "Gagal mengirim pengingat." },
        }));
      } else if (json.sentCount && json.sentCount > 0) {
        setNudgeFeedback((prev) => ({
          ...prev,
          [targetUserId]: { text: `Notifikasi terkirim ke ${nama}!` },
        }));
      } else {
        setNudgeFeedback((prev) => ({
          ...prev,
          [targetUserId]: {
            text: `${nama} belum mengaktifkan notifikasi di HP.`,
            needsWa: true,
          },
        }));
      }
    } catch {
      setNudgeFeedback((prev) => ({
        ...prev,
        [targetUserId]: { text: "Gagal mengirim pengingat." },
      }));
    } finally {
      setNudgeLoadingId(null);
    }
  }

  function openWhatsAppGroupReminder() {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://kanthong.vercel.app";
    const text =
      unreportedNames.length > 0
        ? `Halo keluarga *${family.nama_keluarga}*! Pengingat harian Kanthong (${todayFullLabel}):\n\nYang belum mencatat hari ini:\n${unreportedNames.map((n) => `• ${n}`).join("\n")}\n\nYuk catat pengeluaran hari ini atau ketuk "Tidak ada pengeluaran" di:\n${origin}/status`
        : `Alhamdulillah! Semua anggota *${family.nama_keluarga}* sudah mencatat keuangan hari ini (${todayFullLabel}) di Kanthong!`;

    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  function openWhatsAppDirect(member: FamilyMember) {
    const nama = member.profile?.nama ?? "Kak";
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://kanthong.vercel.app";
    const rawPhone = (member.profile?.no_hp ?? "").replace(/\D/g, "");
    const intlPhone = rawPhone.startsWith("0")
      ? `62${rawPhone.slice(1)}`
      : rawPhone;
    const text = `Halo ${nama}, jangan lupa catat transaksi hari ini di Kanthong ya (atau ketuk "Tidak ada pengeluaran"): ${origin}/status`;
    const base = intlPhone ? `https://wa.me/${intlPhone}` : "https://wa.me/";
    window.open(
      `${base}?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  function handleSaveReminderSettings(e: React.FormEvent) {
    e.preventDefault();
    setSettingsMsg(null);
    setSettingsErr(null);
    startTransition(async () => {
      const res = await updateFamilyReminderSettingsAction({
        familyId: family.id,
        reminderTime,
        timezone,
        dailyScanLimit,
      });
      if (!res.ok) {
        setSettingsErr(res.error ?? "Gagal menyimpan jadwal pengingat.");
      } else {
        setSettingsMsg("Pengaturan pengingat harian disimpan.");
      }
    });
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-xl font-extrabold text-[#1C1917]">
            Status Hari Ini
          </h1>
          <p className="text-xs text-[#57534E]">
            {todayFullLabel} · Pengingat {reminderLabel}
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
              showSettings
                ? "border-[#15803D] bg-[#DCFCE7] text-[#15803D]"
                : "border-[#E7E5DF] bg-white text-[#1C1917]"
            }`}
          >
            <Settings2 className="h-4 w-4" />
            <span>Atur Jam</span>
          </button>
        )}
      </div>

      {/* Panel Pengaturan Jam Pengingat (Admin) */}
      {isAdmin && showSettings && (
        <form
          onSubmit={handleSaveReminderSettings}
          className="space-y-3 rounded-3xl border border-[#15803D]/30 bg-white p-4 shadow-xs"
        >
          <p className="text-sm font-bold text-[#1C1917]">
            Jadwal Pengingat Harian & Kuota AI
          </p>
          {settingsErr && (
            <div className="flex items-center gap-2 rounded-xl bg-[#FEE2E2] px-3 py-2 text-xs text-[#991B1B]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{settingsErr}</span>
            </div>
          )}
          {settingsMsg && (
            <div className="flex items-center gap-2 rounded-xl bg-[#DCFCE7] px-3 py-2 text-xs text-[#166534]">
              <Check className="h-4 w-4 shrink-0" />
              <span>{settingsMsg}</span>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#57534E]">
                Jam Pengingat
              </label>
              <input
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] px-3 text-sm font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#57534E]">
                Zona Waktu
              </label>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] px-3 text-xs font-bold"
              >
                <option value="Asia/Jakarta">WIB (Jakarta)</option>
                <option value="Asia/Makassar">WITA (Makassar)</option>
                <option value="Asia/Jayapura">WIT (Jayapura)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#57534E]">
              Batas Scan Nota AI per Hari (per keluarga)
            </label>
            <input
              type="number"
              min={1}
              max={200}
              value={dailyScanLimit}
              onChange={(e) => setDailyScanLimit(Number(e.target.value) || 20)}
              className="min-h-11 w-full rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] px-3 text-sm font-bold"
            />
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#15803D] text-xs font-bold text-white hover:bg-[#166534] disabled:opacity-60"
          >
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <span>Simpan Pengaturan</span>
            )}
          </button>
        </form>
      )}

      {/* Progress Hero */}
      <section className="rounded-3xl border border-[#E7E5DF] bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#57534E]">
              Kepatuhan Hari Ini
            </p>
            <p className="mt-0.5 text-2xl font-extrabold text-[#1C1917]">
              {reportedCount} / {totalWajib}{" "}
              <span className="text-sm font-semibold text-[#57534E]">
                sudah lapor
              </span>
            </p>
          </div>
          <span
            className={`rounded-2xl px-3.5 py-2 text-lg font-extrabold ${
              progressPct === 100
                ? "bg-[#DCFCE7] text-[#15803D]"
                : "bg-[#FEF3C7] text-[#92400E]"
            }`}
          >
            {progressPct}%
          </span>
        </div>

        <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-[#F2F1EB]">
          <div
            className="h-full rounded-full bg-[#15803D] transition-all"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {!myTodayCheckin ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#FAFAF7] p-3 ring-1 ring-[#E7E5DF]">
            <p className="text-xs font-semibold text-[#1C1917]">
              Tidak belanja apa pun hari ini?
            </p>
            <button
              type="button"
              onClick={handleNoSpendToday}
              disabled={isPending}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#15803D] px-4 text-xs font-bold text-white shadow-2xs hover:bg-[#166534] disabled:opacity-60"
            >
              {isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              <span>Hari ini tidak ada pengeluaran</span>
            </button>
          </div>
        ) : (
          <div className="mt-4 flex items-center gap-2 rounded-2xl bg-[#DCFCE7]/60 px-3.5 py-2.5 text-xs font-bold text-[#166534]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              Anda sudah lapor hari ini (
              {myTodayCheckin.status === "ada_transaksi"
                ? "ada transaksi tercatat"
                : "tidak ada pengeluaran"}
              ).
            </span>
          </div>
        )}
      </section>

      {/* Aktivasi Web Push Notification */}
      <PushNotificationCard reminderTimeLabel={reminderLabel} />

      {/* Daftar Anggota Wajib Catat */}
      <section className="rounded-3xl border border-[#E7E5DF] bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#1C1917]">
            Anggota Wajib Catat ({totalWajib})
          </h2>
          <button
            type="button"
            onClick={openWhatsAppGroupReminder}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#DCFCE7] px-3 py-1.5 text-xs font-bold text-[#15803D] hover:bg-[#BBF7D0]"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>Kirim ke WA</span>
          </button>
        </div>

        <div className="divide-y divide-[#F2F1EB]">
          {wajibMembers.map((m) => {
            const nama = m.profile?.nama ?? "Anggota";
            const checkin = checkinMap.get(`${m.user_id}_${todayStr}`);
            const txCount = todayTxCounts[m.user_id] ?? 0;
            const feedback = nudgeFeedback[m.user_id];
            const isSelf = m.user_id === currentUserId;

            return (
              <div key={m.id} className="space-y-2 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${
                        checkin
                          ? "bg-[#DCFCE7] text-[#15803D]"
                          : "bg-[#FEF3C7] text-[#92400E]"
                      }`}
                    >
                      {nama.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#1C1917]">
                        {nama}
                        {isSelf && (
                          <span className="ml-1 text-xs font-normal text-[#57534E]">
                            (Anda)
                          </span>
                        )}
                      </p>
                      {checkin ? (
                        <span
                          className={`mt-0.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            checkin.status === "ada_transaksi"
                              ? "bg-[#DCFCE7] text-[#15803D]"
                              : "bg-[#CCFBF1] text-[#0F766E]"
                          }`}
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          {checkin.status === "ada_transaksi"
                            ? `Sudah catat · ${Math.max(1, txCount)} transaksi`
                            : "Tidak ada pengeluaran"}
                        </span>
                      ) : (
                        <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-bold text-[#92400E]">
                          <Clock className="h-3 w-3" />
                          Belum catat hari ini
                        </span>
                      )}
                    </div>
                  </div>

                  {!checkin && isAdmin && !isSelf && (
                    <button
                      type="button"
                      onClick={() => handleNudgeMember(m.user_id, nama)}
                      disabled={nudgeLoadingId === m.user_id}
                      className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#15803D] px-3 text-xs font-bold text-white hover:bg-[#166534] disabled:opacity-60"
                    >
                      {nudgeLoadingId === m.user_id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <BellRing className="h-3.5 w-3.5" />
                      )}
                      <span>Ingatkan</span>
                    </button>
                  )}
                </div>

                {feedback && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FAFAF7] px-3 py-2 text-xs text-[#57534E]">
                    <span>{feedback.text}</span>
                    {feedback.needsWa && (
                      <button
                        type="button"
                        onClick={() => openWhatsAppDirect(m)}
                        className="font-bold text-[#15803D] hover:underline"
                      >
                        Ingatkan lewat WhatsApp →
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {optionalMembers.length > 0 && (
          <p className="mt-3 border-t border-[#F2F1EB] pt-3 text-[11px] text-[#57534E]">
            {optionalMembers.length} anggota lain berstatus opsional (tidak
            wajib catat harian). Ubah di menu Pengaturan.
          </p>
        )}
      </section>

      {/* Rekap Kepatuhan Mingguan (7 Hari Terakhir - PRD 6.4) */}
      <section className="rounded-3xl border border-[#E7E5DF] bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-[#15803D]" />
          <h2 className="text-base font-bold text-[#1C1917]">
            Rekap Kepatuhan 7 Hari Terakhir
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[320px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#F2F1EB] text-[#57534E]">
                <th className="py-2 pr-2 font-semibold">Anggota</th>
                {last7Days.map((d) => (
                  <th
                    key={d.dateStr}
                    className={`px-1 py-2 text-center font-semibold ${
                      d.dateStr === todayStr ? "text-[#15803D]" : ""
                    }`}
                  >
                    <div>{d.shortDay}</div>
                    <div className="text-[10px] font-normal">{d.dayNum}</div>
                  </th>
                ))}
                <th className="py-2 pl-2 text-right font-semibold">Skor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F1EB]">
              {wajibMembers.map((m) => {
                const nama = m.profile?.nama ?? "Anggota";
                let activeDays = 0;
                for (const d of last7Days) {
                  if (checkinMap.has(`${m.user_id}_${d.dateStr}`)) {
                    activeDays += 1;
                  }
                }
                const pct = Math.round((activeDays / 7) * 100);
                return (
                  <tr key={m.id}>
                    <td className="max-w-24 truncate py-2.5 pr-2 font-bold text-[#1C1917]">
                      {nama}
                    </td>
                    {last7Days.map((d) => {
                      const c = checkinMap.get(`${m.user_id}_${d.dateStr}`);
                      return (
                        <td key={d.dateStr} className="px-1 py-2.5 text-center">
                          {c ? (
                            <span
                              title={
                                c.status === "ada_transaksi"
                                  ? "Ada transaksi"
                                  : "Tidak ada pengeluaran"
                              }
                              className={`mx-auto flex h-6 w-6 items-center justify-center rounded-full text-white ${
                                c.status === "ada_transaksi"
                                  ? "bg-[#15803D]"
                                  : "bg-[#0F766E]"
                              }`}
                            >
                              <Check className="h-3.5 w-3.5 stroke-[3]" />
                            </span>
                          ) : (
                            <span
                              title="Belum lapor"
                              className="mx-auto block h-6 w-6 rounded-full border border-dashed border-[#D6D3CB] bg-[#FAFAF7]"
                            />
                          )}
                        </td>
                      );
                    })}
                    <td className="py-2.5 pl-2 text-right">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          activeDays >= 5
                            ? "bg-[#DCFCE7] text-[#15803D]"
                            : "bg-[#FEF3C7] text-[#92400E]"
                        }`}
                      >
                        {pct}%
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-[#57534E]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-[#15803D]" />
            Ada transaksi
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-[#0F766E]" />
            Tidak ada pengeluaran
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full border border-dashed border-[#A8A29E] bg-[#FAFAF7]" />
            Belum lapor
          </span>
        </div>
      </section>
    </div>
  );
}
