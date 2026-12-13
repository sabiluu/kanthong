"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Lock,
  Plus,
  CheckCircle2,
  Users,
  Loader2,
  Image as ImageIcon,
  Camera,
  Sparkles,
} from "lucide-react";
import {
  DashboardCharts,
  type CategorySlice,
  type MemberSpend,
  type MonthlyTrendPoint,
} from "@/features/dashboard/components/dashboard-charts";
import { TransactionDetailModal } from "@/features/transactions/components/transaction-detail-modal";
import { QuickEntrySheet } from "@/features/transactions/components/quick-entry-sheet";
import { ScanReceiptSheet } from "@/features/transactions/components/scan-receipt-sheet";
import { markNoSpendTodayAction } from "@/features/transactions/actions";
import { getCategoryIcon } from "@/lib/utils/category-icons";
import {
  formatBulanID,
  formatRupiah,
  formatTanggalRelatif,
} from "@/lib/utils/format";
import type {
  Category,
  DailyCheckin,
  Family,
  FamilyMember,
  TransactionRow,
} from "@/types/database";

interface DashboardViewProps {
  family: Family;
  currentUserId: string;
  isAdmin: boolean;
  selectedMonth: string;
  members: FamilyMember[];
  categories: Category[];
  usageCount: Record<string, number>;
  monthTransactions: TransactionRow[];
  sixMonthTransactions: Array<{
    tanggal: string;
    jenis: "masuk" | "keluar";
    nominal: number;
    user_id: string;
  }>;
  lastSixMonths: string[];
  todayCheckins: DailyCheckin[];
}

function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function DashboardView({
  family,
  currentUserId,
  isAdmin,
  selectedMonth,
  members,
  categories,
  usageCount,
  monthTransactions,
  sixMonthTransactions,
  lastSixMonths,
  todayCheckins,
}: DashboardViewProps) {
  const router = useRouter();
  const [scope, setScope] = useState<"keluarga" | "pribadi">("keluarga");
  const [selectedTx, setSelectedTx] = useState<TransactionRow | null>(null);
  const [quickOpen, setQuickOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );
  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.user_id, m])),
    [members]
  );

  const scopedMonthTx = useMemo(() => {
    if (scope === "pribadi") {
      return monthTransactions.filter((t) => t.user_id === currentUserId);
    }
    return monthTransactions;
  }, [monthTransactions, scope, currentUserId]);

  const { totalMasuk, totalKeluar, saldo } = useMemo(() => {
    let masuk = 0;
    let keluar = 0;
    for (const tx of scopedMonthTx) {
      if (tx.jenis === "masuk") masuk += Number(tx.nominal);
      else keluar += Number(tx.nominal);
    }
    return { totalMasuk: masuk, totalKeluar: keluar, saldo: masuk - keluar };
  }, [scopedMonthTx]);

  const categorySlices = useMemo<CategorySlice[]>(() => {
    const totals = new Map<string, number>();
    let grandTotal = 0;
    for (const tx of scopedMonthTx) {
      if (tx.jenis !== "keluar") continue;
      const amt = Number(tx.nominal);
      totals.set(tx.category_id, (totals.get(tx.category_id) ?? 0) + amt);
      grandTotal += amt;
    }
    if (grandTotal === 0) return [];
    return Array.from(totals.entries())
      .map(([cid, total]) => {
        const cat = categoryMap.get(cid);
        return {
          id: cid,
          nama: cat?.nama ?? "Lainnya",
          warna: cat?.warna ?? "#57534E",
          total,
          percent: Math.round((total / grandTotal) * 100),
        };
      })
      .sort((a, b) => b.total - a.total);
  }, [scopedMonthTx, categoryMap]);

  const memberSpends = useMemo<MemberSpend[]>(() => {
    const totals = new Map<string, number>();
    let grandTotal = 0;
    for (const tx of monthTransactions) {
      if (tx.jenis !== "keluar") continue;
      const amt = Number(tx.nominal);
      totals.set(tx.user_id, (totals.get(tx.user_id) ?? 0) + amt);
      grandTotal += amt;
    }
    if (grandTotal === 0) return [];
    return Array.from(totals.entries())
      .map(([uid, total]) => ({
        userId: uid,
        nama: memberMap.get(uid)?.profile?.nama ?? "Anggota",
        total,
        percent: Math.round((total / grandTotal) * 100),
      }))
      .sort((a, b) => b.total - a.total);
  }, [monthTransactions, memberMap]);

  const monthlyTrend = useMemo<MonthlyTrendPoint[]>(() => {
    const bucket = new Map<string, { masuk: number; keluar: number }>();
    for (const ym of lastSixMonths) {
      bucket.set(ym, { masuk: 0, keluar: 0 });
    }
    for (const tx of sixMonthTransactions) {
      if (scope === "pribadi" && tx.user_id !== currentUserId) continue;
      const ym = tx.tanggal.slice(0, 7);
      const entry = bucket.get(ym);
      if (!entry) continue;
      if (tx.jenis === "masuk") entry.masuk += Number(tx.nominal);
      else entry.keluar += Number(tx.nominal);
    }
    return lastSixMonths.map((ym) => {
      const e = bucket.get(ym) ?? { masuk: 0, keluar: 0 };
      return {
        ym,
        label: formatBulanID(ym, true),
        masuk: e.masuk,
        keluar: e.keluar,
      };
    });
  }, [lastSixMonths, sixMonthTransactions, scope, currentUserId]);

  const wajibMembers = members.filter((m) => m.wajib_catat);
  const checkedInUserIds = new Set(todayCheckins.map((c) => c.user_id));
  const checkedCount = wajibMembers.filter((m) =>
    checkedInUserIds.has(m.user_id)
  ).length;
  const userCheckedInToday = checkedInUserIds.has(currentUserId);

  function handleNoSpend() {
    startTransition(async () => {
      await markNoSpendTodayAction(family.id);
    });
  }

  return (
    <div className="space-y-4">
      {/* Scope Switcher + Month Picker */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="grid grid-cols-2 rounded-2xl bg-[#F2F1EB] p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setScope("keluarga")}
            className={`rounded-xl px-4 py-2 transition ${
              scope === "keluarga"
                ? "bg-white text-[#15803D] shadow-2xs"
                : "text-[#57534E]"
            }`}
          >
            Keluarga
          </button>
          <button
            type="button"
            onClick={() => setScope("pribadi")}
            className={`rounded-xl px-4 py-2 transition ${
              scope === "pribadi"
                ? "bg-white text-[#15803D] shadow-2xs"
                : "text-[#57534E]"
            }`}
          >
            Pribadi
          </button>
        </div>

        <div className="flex items-center gap-1 rounded-2xl border border-[#E7E5DF] bg-white px-2 py-1 text-xs font-bold text-[#1C1917]">
          <button
            type="button"
            aria-label="Bulan sebelumnya"
            onClick={() =>
              router.push(`/?bulan=${shiftMonth(selectedMonth, -1)}`)
            }
            className="flex h-8 w-8 items-center justify-center rounded-xl hover:bg-[#F2F1EB]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-28 text-center">
            {formatBulanID(selectedMonth)}
          </span>
          <button
            type="button"
            aria-label="Bulan berikutnya"
            onClick={() =>
              router.push(`/?bulan=${shiftMonth(selectedMonth, 1)}`)
            }
            className="flex h-8 w-8 items-center justify-center rounded-xl hover:bg-[#F2F1EB]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Hero Ringkasan Saldo */}
      <section className="rounded-3xl border border-[#E7E5DF] bg-white p-5 shadow-xs">
        <p className="text-xs font-semibold text-[#57534E]">
          Sisa Saldo {scope === "keluarga" ? "Keluarga" : "Pribadi"} ·{" "}
          {formatBulanID(selectedMonth)}
        </p>
        <p
          className={`tabular-rupiah mt-1 text-3xl font-extrabold tracking-tight ${
            saldo < 0 ? "text-[#DC2626]" : "text-[#1C1917]"
          }`}
        >
          {formatRupiah(saldo)}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-[#DCFCE7]/60 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#166534]">
              <ArrowDownLeft className="h-4 w-4" />
              <span>Pemasukan</span>
            </div>
            <p className="tabular-rupiah mt-1 text-base font-extrabold text-[#15803D]">
              {formatRupiah(totalMasuk)}
            </p>
          </div>
          <div className="rounded-2xl bg-[#FEE2E2]/60 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#991B1B]">
              <ArrowUpRight className="h-4 w-4" />
              <span>Pengeluaran</span>
            </div>
            <p className="tabular-rupiah mt-1 text-base font-extrabold text-[#DC2626]">
              {formatRupiah(totalKeluar)}
            </p>
          </div>
        </div>
      </section>

      {/* Aksi Cepat: Scan Nota Otomatis & Status Hari Ini */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setScanOpen(true)}
          className="flex items-center justify-between gap-3 rounded-2xl border border-[#F59E0B]/40 bg-gradient-to-r from-[#FEF3C7]/80 to-white px-4 py-3 text-left shadow-2xs transition hover:border-[#D97706] active:scale-[0.99]"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#D97706] text-white shadow-2xs">
              <Camera className="h-5 w-5" />
            </div>
            <div>
              <p className="flex items-center gap-1 text-xs font-extrabold text-[#1C1917]">
                <span>Scan Nota Otomatis</span>
                <Sparkles className="h-3.5 w-3.5 text-[#D97706]" />
              </p>
              <p className="text-[11px] text-[#57534E]">
                Foto struk, AI isi nominal &amp; kategori otomatis
              </p>
            </div>
          </div>
        </button>

        <section className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E7E5DF] bg-white px-4 py-3 shadow-2xs">
          <Link href="/status" className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#15803D]">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-[#1C1917]">
                Status Hari Ini: {checkedCount}/{wajibMembers.length} lapor →
              </p>
              <p className="text-[11px] text-[#57534E]">
                {userCheckedInToday
                  ? "Anda sudah tercatat hari ini."
                  : "Belum belanja hari ini?"}
              </p>
            </div>
          </Link>

          {!userCheckedInToday && (
            <button
              type="button"
              onClick={handleNoSpend}
              disabled={isPending}
              className="inline-flex items-center gap-1 rounded-xl bg-[#FAFAF7] px-2.5 py-1.5 text-[11px] font-bold text-[#15803D] ring-1 ring-[#15803D]/30 hover:bg-[#DCFCE7]/50"
            >
              {isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              <span>Nihil hari ini</span>
            </button>
          )}
        </section>
      </div>

      {/* Grafik Dashboard (Kategori, Anggota, Tren 6 Bulan) */}
      <DashboardCharts
        categorySlices={categorySlices}
        memberSpends={memberSpends}
        monthlyTrend={monthlyTrend}
        scope={scope}
      />

      {/* Daftar Transaksi Terbaru */}
      <section className="rounded-3xl border border-[#E7E5DF] bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-[#1C1917]">
            Transaksi Terbaru
          </h2>
          <Link
            href="/transaksi"
            className="text-xs font-bold text-[#15803D] hover:underline"
          >
            Lihat semua & filter →
          </Link>
        </div>

        {scopedMonthTx.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm font-medium text-[#57534E]">
              Belum ada transaksi di {formatBulanID(selectedMonth)}.
            </p>
            <button
              type="button"
              onClick={() => setQuickOpen(true)}
              className="mt-3 inline-flex items-center gap-1.5 rounded-2xl bg-[#15803D] px-4 py-2.5 text-xs font-bold text-white"
            >
              <Plus className="h-4 w-4" />
              <span>Catat Transaksi Pertama</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#F2F1EB]">
            {scopedMonthTx.slice(0, 10).map((tx) => {
              const cat = categoryMap.get(tx.category_id);
              const member = memberMap.get(tx.user_id);
              const Icon = getCategoryIcon(cat?.ikon ?? "tag");
              const hidden = Boolean(tx.rincian_tersembunyi);
              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => setSelectedTx(tx)}
                  className="flex w-full items-center justify-between gap-3 py-3 text-left transition hover:bg-[#FAFAF7]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-white"
                      style={{ backgroundColor: cat?.warna ?? "#15803D" }}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-sm font-bold text-[#1C1917]">
                          {cat?.nama ?? "Kategori"}
                        </p>
                        {tx.pribadi && (
                          <Lock
                            className="h-3 w-3 shrink-0 text-[#D97706]"
                            aria-label="Transaksi Pribadi"
                          />
                        )}
                        {!hidden && tx.foto_struk_path && (
                          <ImageIcon
                            className="h-3 w-3 shrink-0 text-[#57534E]"
                            aria-label="Ada foto struk"
                          />
                        )}
                      </div>
                      <p className="truncate text-xs text-[#57534E]">
                        {member?.profile?.nama ?? "Anggota"} ·{" "}
                        {formatTanggalRelatif(tx.tanggal)}
                        {hidden
                          ? " · Rincian pribadi"
                          : tx.catatan
                            ? ` · ${tx.catatan}`
                            : ""}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`tabular-rupiah shrink-0 text-sm font-extrabold ${
                      tx.jenis === "masuk" ? "text-[#15803D]" : "text-[#DC2626]"
                    }`}
                  >
                    {formatRupiah(Number(tx.nominal), {
                      showSign: true,
                      jenis: tx.jenis,
                    })}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {quickOpen && (
        <QuickEntrySheet
          open={quickOpen}
          onClose={() => setQuickOpen(false)}
          familyId={family.id}
          categories={categories}
          usageCount={usageCount}
        />
      )}

      {scanOpen && (
        <ScanReceiptSheet
          open={scanOpen}
          onClose={() => setScanOpen(false)}
          familyId={family.id}
          categories={categories}
        />
      )}

      <TransactionDetailModal
        transaction={selectedTx}
        onClose={() => setSelectedTx(null)}
        familyId={family.id}
        currentUserId={currentUserId}
        isAdmin={isAdmin}
        categories={categories}
        members={members}
        usageCount={usageCount}
      />
    </div>
  );
}
