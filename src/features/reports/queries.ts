import { createClient } from "@/lib/supabase/server";
import { getMonthRange } from "@/lib/utils/format";
import type {
  BudgetRow,
  Category,
  FamilyMember,
  TransactionRow,
} from "@/types/database";

export interface ReportCategoryItem {
  id: string;
  nama: string;
  warna: string;
  ikon: string;
  total: number;
  count: number;
  percent: number;
  budgetLimit: number | null;
  budgetPercent: number | null;
}

export interface ReportMemberItem {
  userId: string;
  nama: string;
  masuk: number;
  keluar: number;
  txCount: number;
  expensePercent: number;
}

export interface ReportTransactionItem {
  id: string;
  tanggal: string;
  jenis: "masuk" | "keluar";
  nominal: number;
  categoryId: string;
  categoryName: string;
  memberName: string;
  catatan: string | null;
  pribadi: boolean;
  rincianTersembunyi: boolean;
  sumberInput: string;
}

export interface MonthlyReportData {
  familyId: string;
  familyName: string;
  month: string;
  prevMonth: string;
  totalMasuk: number;
  totalKeluar: number;
  saldo: number;
  txCount: number;
  prevMasuk: number;
  prevKeluar: number;
  prevSaldo: number;
  keluarDelta: number;
  keluarDeltaPct: number | null;
  masukDeltaPct: number | null;
  expenseByCategory: ReportCategoryItem[];
  incomeByCategory: ReportCategoryItem[];
  byMember: ReportMemberItem[];
  transactions: ReportTransactionItem[];
}

export function getPreviousMonthYm(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  const dt = new Date(y, m - 2, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
}

export async function getMonthlyReportData(
  familyId: string,
  ym: string
): Promise<MonthlyReportData | null> {
  const supabase = await createClient();
  const prevMonth = getPreviousMonthYm(ym);
  const { start, end } = getMonthRange(ym);
  const { start: prevStart, end: prevEnd } = getMonthRange(prevMonth);
  const bulanDate = `${ym}-01`;

  const [familyRes, membersRes, categoriesRes, budgetsRes, curTxRes, prevTxRes] =
    await Promise.all([
      supabase
        .from("families")
        .select("id, nama_keluarga")
        .eq("id", familyId)
        .maybeSingle(),
      supabase
        .from("family_members")
        .select("*, profile:profiles(*)")
        .eq("family_id", familyId)
        .order("joined_at", { ascending: true }),
      supabase
        .from("categories")
        .select("*")
        .eq("family_id", familyId)
        .order("urutan", { ascending: true }),
      supabase
        .from("budgets")
        .select("*")
        .eq("family_id", familyId)
        .eq("bulan", bulanDate),
      supabase
        .from("v_transactions")
        .select("*")
        .eq("family_id", familyId)
        .gte("tanggal", start)
        .lte("tanggal", end)
        .order("tanggal", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase
        .from("v_transactions")
        .select("jenis, nominal")
        .eq("family_id", familyId)
        .gte("tanggal", prevStart)
        .lte("tanggal", prevEnd),
    ]);

  if (!familyRes.data) return null;

  const members = (membersRes.data ?? []) as FamilyMember[];
  const categories = (categoriesRes.data ?? []) as Category[];
  const budgets = (budgetsRes.data ?? []) as BudgetRow[];
  const curTx = (curTxRes.data ?? []) as TransactionRow[];
  const prevTx = (prevTxRes.data ?? []) as Array<{
    jenis: "masuk" | "keluar";
    nominal: number;
  }>;

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const memberMap = new Map(members.map((m) => [m.user_id, m]));
  const budgetByCat = new Map(
    budgets.map((b) => [b.category_id, Number(b.batas_nominal)])
  );

  let totalMasuk = 0;
  let totalKeluar = 0;
  const expCatAgg = new Map<string, { total: number; count: number }>();
  const incCatAgg = new Map<string, { total: number; count: number }>();
  const memberAgg = new Map<
    string,
    { masuk: number; keluar: number; txCount: number }
  >();

  for (const m of members) {
    memberAgg.set(m.user_id, { masuk: 0, keluar: 0, txCount: 0 });
  }

  for (const tx of curTx) {
    const amt = Number(tx.nominal);
    const mEntry = memberAgg.get(tx.user_id) ?? {
      masuk: 0,
      keluar: 0,
      txCount: 0,
    };
    mEntry.txCount += 1;

    if (tx.jenis === "masuk") {
      totalMasuk += amt;
      mEntry.masuk += amt;
      const cur = incCatAgg.get(tx.category_id) ?? { total: 0, count: 0 };
      cur.total += amt;
      cur.count += 1;
      incCatAgg.set(tx.category_id, cur);
    } else {
      totalKeluar += amt;
      mEntry.keluar += amt;
      const cur = expCatAgg.get(tx.category_id) ?? { total: 0, count: 0 };
      cur.total += amt;
      cur.count += 1;
      expCatAgg.set(tx.category_id, cur);
    }
    memberAgg.set(tx.user_id, mEntry);
  }

  let prevMasuk = 0;
  let prevKeluar = 0;
  for (const tx of prevTx) {
    if (tx.jenis === "masuk") prevMasuk += Number(tx.nominal);
    else prevKeluar += Number(tx.nominal);
  }

  // Sertakan juga kategori yang punya anggaran meski pengeluaran = 0
  for (const b of budgets) {
    if (!expCatAgg.has(b.category_id)) {
      expCatAgg.set(b.category_id, { total: 0, count: 0 });
    }
  }

  const expenseByCategory: ReportCategoryItem[] = Array.from(
    expCatAgg.entries()
  )
    .map(([cid, agg]) => {
      const cat = categoryMap.get(cid);
      const limit = budgetByCat.get(cid) ?? null;
      return {
        id: cid,
        nama: cat?.nama ?? "Lainnya",
        warna: cat?.warna ?? "#57534E",
        ikon: cat?.ikon ?? "tag",
        total: agg.total,
        count: agg.count,
        percent:
          totalKeluar > 0 ? Math.round((agg.total / totalKeluar) * 100) : 0,
        budgetLimit: limit,
        budgetPercent:
          limit && limit > 0 ? Math.round((agg.total / limit) * 100) : null,
      };
    })
    .sort((a, b) => b.total - a.total);

  const incomeByCategory: ReportCategoryItem[] = Array.from(incCatAgg.entries())
    .map(([cid, agg]) => {
      const cat = categoryMap.get(cid);
      return {
        id: cid,
        nama: cat?.nama ?? "Lainnya",
        warna: cat?.warna ?? "#15803D",
        ikon: cat?.ikon ?? "tag",
        total: agg.total,
        count: agg.count,
        percent:
          totalMasuk > 0 ? Math.round((agg.total / totalMasuk) * 100) : 0,
        budgetLimit: null,
        budgetPercent: null,
      };
    })
    .sort((a, b) => b.total - a.total);

  const byMember: ReportMemberItem[] = Array.from(memberAgg.entries())
    .map(([uid, agg]) => ({
      userId: uid,
      nama: memberMap.get(uid)?.profile?.nama ?? "Anggota",
      masuk: agg.masuk,
      keluar: agg.keluar,
      txCount: agg.txCount,
      expensePercent:
        totalKeluar > 0 ? Math.round((agg.keluar / totalKeluar) * 100) : 0,
    }))
    .sort((a, b) => b.keluar - a.keluar);

  const transactions: ReportTransactionItem[] = curTx.map((tx) => ({
    id: tx.id,
    tanggal: tx.tanggal,
    jenis: tx.jenis,
    nominal: Number(tx.nominal),
    categoryId: tx.category_id,
    categoryName: categoryMap.get(tx.category_id)?.nama ?? "Lainnya",
    memberName: memberMap.get(tx.user_id)?.profile?.nama ?? "Anggota",
    catatan: tx.rincian_tersembunyi ? null : tx.catatan,
    pribadi: tx.pribadi,
    rincianTersembunyi: Boolean(tx.rincian_tersembunyi),
    sumberInput: tx.sumber_input,
  }));

  const keluarDelta = totalKeluar - prevKeluar;
  const keluarDeltaPct =
    prevKeluar > 0 ? Math.round((keluarDelta / prevKeluar) * 100) : null;
  const masukDeltaPct =
    prevMasuk > 0
      ? Math.round(((totalMasuk - prevMasuk) / prevMasuk) * 100)
      : null;

  return {
    familyId,
    familyName: familyRes.data.nama_keluarga as string,
    month: ym,
    prevMonth,
    totalMasuk,
    totalKeluar,
    saldo: totalMasuk - totalKeluar,
    txCount: curTx.length,
    prevMasuk,
    prevKeluar,
    prevSaldo: prevMasuk - prevKeluar,
    keluarDelta,
    keluarDeltaPct,
    masukDeltaPct,
    expenseByCategory,
    incomeByCategory,
    byMember,
    transactions,
  };
}
