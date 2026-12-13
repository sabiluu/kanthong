import { handleSchedule } from "@vercel/schedules";
import { metric } from "@vercel/functions";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPushToUser } from "@/lib/push/web-push";

function getLocalDateAndMinutes(timezone: string, now: Date): {
  dateStr: string;
  totalMinutes: number;
} {
  const tz = timezone || "Asia/Jakarta";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");

  return {
    dateStr: `${year}-${month}-${day}`,
    totalMinutes: hour * 60 + minute,
  };
}

function parseTimeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(":").map(Number);
  return (h || 20) * 60 + (m || 0);
}

export const POST = handleSchedule(async (metadata) => {
  const startedAt = performance.now();
  const now = new Date();

  // Abaikan run yang terlalu tertinggal (> 90 menit setelah jadwal) agar tidak mengirim notifikasi tengah malam
  const driftMs = now.getTime() - metadata.scheduledAt.getTime();
  if (driftMs > 90 * 60 * 1000) {
    metric("kanthong.schedule.daily_reminders", 0, { outcome: "skipped_stale" });
    return;
  }

  const admin = createAdminClient();
  const { data: families, error: famError } = await admin
    .from("families")
    .select("id, nama_keluarga, reminder_time, timezone");

  if (famError || !families || families.length === 0) {
    metric("kanthong.schedule.daily_reminders", 0, {
      outcome: famError ? "error" : "empty",
    });
    return;
  }

  let totalSent = 0;

  for (const family of families) {
    const { dateStr, totalMinutes } = getLocalDateAndMinutes(
      family.timezone as string,
      now
    );
    const targetMinutes = parseTimeToMinutes(
      (family.reminder_time as string) || "20:00:00"
    );

    // Kirim jika jam lokal saat ini berada dalam rentang [reminder_time, reminder_time + 59 menit]
    const diff = totalMinutes - targetMinutes;
    if (diff < 0 || diff >= 60) continue;

    const [membersRes, checkinsRes, sentRes] = await Promise.all([
      admin
        .from("family_members")
        .select("user_id, profile:profiles(nama, reminder_enabled)")
        .eq("family_id", family.id)
        .eq("wajib_catat", true),
      admin
        .from("daily_checkins")
        .select("user_id")
        .eq("family_id", family.id)
        .eq("tanggal", dateStr),
      admin
        .from("reminder_deliveries")
        .select("user_id")
        .eq("family_id", family.id)
        .eq("tanggal", dateStr)
        .eq("source", "schedule"),
    ]);

    const checkedIds = new Set(
      (checkinsRes.data ?? []).map((r) => String(r.user_id))
    );
    const alreadyRemindedIds = new Set(
      (sentRes.data ?? []).map((r) => String(r.user_id))
    );

    for (const member of membersRes.data ?? []) {
      const uid = String(member.user_id);
      const prof = member.profile as unknown as {
        nama?: string;
        reminder_enabled?: boolean;
      } | null;

      if (checkedIds.has(uid) || alreadyRemindedIds.has(uid)) continue;
      if (prof && prof.reminder_enabled === false) continue;

      // Catat delivery terlebih dahulu secara idempoten (unique index mencegah dobel kirim)
      const { error: lockErr } = await admin
        .from("reminder_deliveries")
        .insert({
          family_id: family.id,
          user_id: uid,
          tanggal: dateStr,
          source: "schedule",
          execution_id: metadata.executionId,
        });

      if (lockErr) continue;

      const res = await sendPushToUser(uid, {
        title: `Pengingat Harian · ${family.nama_keluarga}`,
        body: "Yuk catat pemasukan & pengeluaran hari ini di Kanthong, atau lapor tidak ada pengeluaran.",
        url: "/status",
        tag: `daily-${family.id}-${dateStr}`,
      });

      if (res.sentCount > 0) totalSent += 1;
    }
  }

  metric("kanthong.schedule.daily_reminders", totalSent, { outcome: "success" });
  metric(
    "kanthong.schedule.daily_reminders_ms",
    Math.round(performance.now() - startedAt),
    { outcome: "success" }
  );
});
