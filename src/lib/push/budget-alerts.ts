import { metric } from "@vercel/functions";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPushToUser } from "@/lib/push/web-push";
import { formatBulanID, formatRupiah, getMonthRange } from "@/lib/utils/format";

export async function checkAndNotifyBudgetThreshold(
  familyId: string,
  categoryId: string,
  tanggal: string
): Promise<void> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return;

  const ym = tanggal.slice(0, 7);
  const bulanDate = `${ym}-01`;
  const { start, end } = getMonthRange(ym);

  const admin = createAdminClient();

  const [budgetRes, txRes, categoryRes, familyRes] = await Promise.all([
    admin
      .from("budgets")
      .select("id, batas_nominal, notified_80_at, notified_100_at")
      .eq("family_id", familyId)
      .eq("category_id", categoryId)
      .eq("bulan", bulanDate)
      .maybeSingle(),
    admin
      .from("transactions")
      .select("nominal")
      .eq("family_id", familyId)
      .eq("category_id", categoryId)
      .eq("jenis", "keluar")
      .gte("tanggal", start)
      .lte("tanggal", end),
    admin
      .from("categories")
      .select("nama")
      .eq("id", categoryId)
      .maybeSingle(),
    admin
      .from("families")
      .select("nama_keluarga")
      .eq("id", familyId)
      .maybeSingle(),
  ]);

  const budget = budgetRes.data;
  if (!budget) return;

  const limit = Number(budget.batas_nominal);
  if (limit <= 0) return;

  const spent = (txRes.data ?? []).reduce(
    (sum, row) => sum + Number(row.nominal),
    0
  );
  const pct = Math.round((spent / limit) * 100);

  let threshold: "80" | "100" | null = null;
  if (pct >= 100 && !budget.notified_100_at) {
    // Atomic update guard mencegah notifikasi ganda jika dua transaksi masuk bersamaan
    const { data: locked } = await admin
      .from("budgets")
      .update({
        notified_100_at: new Date().toISOString(),
        notified_80_at: budget.notified_80_at ?? new Date().toISOString(),
      })
      .eq("id", budget.id)
      .is("notified_100_at", null)
      .select("id")
      .maybeSingle();

    if (locked) threshold = "100";
  } else if (pct >= 80 && !budget.notified_80_at) {
    const { data: locked } = await admin
      .from("budgets")
      .update({ notified_80_at: new Date().toISOString() })
      .eq("id", budget.id)
      .is("notified_80_at", null)
      .select("id")
      .maybeSingle();

    if (locked) threshold = "80";
  }

  if (!threshold) return;

  const { data: members } = await admin
    .from("family_members")
    .select("user_id, profile:profiles(reminder_enabled)")
    .eq("family_id", familyId);

  const catName = (categoryRes.data?.nama as string | undefined) ?? "Kategori";
  const famName =
    (familyRes.data?.nama_keluarga as string | undefined) ?? "Keluarga";
  const monthLabel = formatBulanID(ym);

  const title =
    threshold === "100"
      ? `Anggaran ${catName} Mencapai 100%!`
      : `Peringatan Anggaran ${catName} (${pct}%)`;

  const body =
    threshold === "100"
      ? `${famName} telah memakai ${formatRupiah(spent)} dari batas ${formatRupiah(limit)} di ${monthLabel}.`
      : `${famName} sudah memakai ${formatRupiah(spent)} (${pct}%) dari batas ${formatRupiah(limit)} di ${monthLabel}.`;

  await Promise.allSettled(
    (members ?? []).map((m) => {
      const prof = m.profile as unknown as { reminder_enabled?: boolean } | null;
      if (prof && prof.reminder_enabled === false) return Promise.resolve();
      return sendPushToUser(String(m.user_id), {
        title,
        body,
        url: `/anggaran?bulan=${ym}`,
        tag: `budget-${budget.id}-${threshold}`,
      });
    })
  );

  metric("kanthong.budget.alert", 1, { threshold });
}
