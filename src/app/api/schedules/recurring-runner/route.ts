import crypto from "node:crypto";
import { handleSchedule } from "@vercel/schedules";
import { metric } from "@vercel/functions";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPushToUser } from "@/lib/push/web-push";
import { checkAndNotifyBudgetThreshold } from "@/lib/push/budget-alerts";
import { advanceRecurringDate } from "@/features/recurring/utils";
import { formatRupiah, getTodayWIB } from "@/lib/utils/format";
import type { RecurringFrequency } from "@/types/database";

function makeDeterministicUuid(seed: string): string {
  const hex = crypto.createHash("sha256").update(seed).digest("hex").slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(
    17,
    20
  )}-${hex.slice(20, 32)}`;
}

export const POST = handleSchedule(async () => {
  const startedAt = performance.now();
  const today = getTodayWIB();
  const admin = createAdminClient();

  const { data: dueRows, error } = await admin
    .from("recurring_transactions")
    .select("*, category:categories(nama)")
    .eq("aktif", true)
    .lte("tanggal_berikutnya", today)
    .limit(200);

  if (error || !dueRows || dueRows.length === 0) {
    metric("kanthong.schedule.recurring_runner", 0, {
      outcome: error ? "error" : "none_due",
    });
    return;
  }

  let processed = 0;

  for (const rec of dueRows) {
    const dueDate = String(rec.tanggal_berikutnya);
    const mutationId = makeDeterministicUuid(`recurring:${rec.id}:${dueDate}`);

    const { error: upsertErr } = await admin.from("transactions").upsert(
      {
        client_mutation_id: mutationId,
        family_id: rec.family_id,
        user_id: rec.user_id,
        created_by: rec.user_id,
        jenis: rec.jenis,
        nominal: Number(rec.nominal),
        category_id: rec.category_id,
        tanggal: dueDate,
        catatan: rec.catatan,
        pribadi: false,
        sumber_input: "recurring",
        recurring_id: rec.id,
      },
      { onConflict: "client_mutation_id", ignoreDuplicates: true }
    );

    if (upsertErr) continue;

    // Majukan tanggal_berikutnya hingga melewati hari ini
    let nextDate = advanceRecurringDate(
      dueDate,
      rec.frekuensi as RecurringFrequency
    );
    let guard = 0;
    while (nextDate <= today && guard < 12) {
      nextDate = advanceRecurringDate(
        nextDate,
        rec.frekuensi as RecurringFrequency
      );
      guard += 1;
    }

    await admin
      .from("recurring_transactions")
      .update({ tanggal_berikutnya: nextDate })
      .eq("id", rec.id);

    processed += 1;

    if (rec.jenis === "keluar") {
      await checkAndNotifyBudgetThreshold(
        String(rec.family_id),
        String(rec.category_id),
        dueDate
      ).catch(() => {});
    }

    const catObj = rec.category as unknown as { nama?: string } | null;
    const catName = catObj?.nama ?? "Transaksi Rutin";

    await sendPushToUser(String(rec.user_id), {
      title: "Transaksi Rutin Tercatat Otomatis",
      body: `${catName} ${formatRupiah(Number(rec.nominal))}${
        rec.catatan ? ` · ${rec.catatan}` : ""
      } sudah masuk catatan Kanthong.`,
      url: "/transaksi",
      tag: `recurring-${rec.id}-${dueDate}`,
    }).catch(() => {});
  }

  metric("kanthong.schedule.recurring_runner", processed, {
    outcome: "success",
  });
  metric(
    "kanthong.schedule.recurring_runner_ms",
    Math.round(performance.now() - startedAt),
    { outcome: "success" }
  );
});
