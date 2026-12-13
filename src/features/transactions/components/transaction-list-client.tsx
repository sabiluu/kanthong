"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Search,
  SlidersHorizontal,
  Lock,
  Image as ImageIcon,
  X,
  Repeat,
} from "lucide-react";
import { getCategoryIcon } from "@/lib/utils/category-icons";
import { formatRupiah, formatTanggalRelatif } from "@/lib/utils/format";
import { TransactionDetailModal } from "@/features/transactions/components/transaction-detail-modal";
import type {
  Category,
  FamilyMember,
  TransactionRow,
} from "@/types/database";

interface TransactionListClientProps {
  familyId: string;
  currentUserId: string;
  isAdmin: boolean;
  transactions: TransactionRow[];
  categories: Category[];
  members: FamilyMember[];
  usageCount: Record<string, number>;
}

export function TransactionListClient({
  familyId,
  currentUserId,
  isAdmin,
  transactions,
  categories,
  members,
  usageCount,
}: TransactionListClientProps) {
  const [query, setQuery] = useState("");
  const [filterJenis, setFilterJenis] = useState<"semua" | "keluar" | "masuk">("semua");
  const [filterMember, setFilterMember] = useState<string>("semua");
  const [filterCategory, setFilterCategory] = useState<string>("semua");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [showFilters, setShowFilters] = useState(false);
  const [selectedTx, setSelectedTx] = useState<TransactionRow | null>(null);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );
  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.user_id, m])),
    [members]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (filterJenis !== "semua" && tx.jenis !== filterJenis) return false;
      if (filterMember !== "semua" && tx.user_id !== filterMember) return false;
      if (filterCategory !== "semua" && tx.category_id !== filterCategory) return false;
      if (dateFrom && tx.tanggal < dateFrom) return false;
      if (dateTo && tx.tanggal > dateTo) return false;
      if (q) {
        const catName = categoryMap.get(tx.category_id)?.nama.toLowerCase() ?? "";
        const memberName = memberMap.get(tx.user_id)?.profile?.nama.toLowerCase() ?? "";
        const note = (tx.catatan ?? "").toLowerCase();
        if (!catName.includes(q) && !memberName.includes(q) && !note.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [
    transactions,
    query,
    filterJenis,
    filterMember,
    filterCategory,
    dateFrom,
    dateTo,
    categoryMap,
    memberMap,
  ]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, TransactionRow[]>();
    for (const tx of filtered) {
      const list = map.get(tx.tanggal) ?? [];
      list.push(tx);
      map.set(tx.tanggal, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const totals = useMemo(() => {
    let masuk = 0;
    let keluar = 0;
    for (const tx of filtered) {
      if (tx.jenis === "masuk") masuk += Number(tx.nominal);
      else keluar += Number(tx.nominal);
    }
    return { masuk, keluar };
  }, [filtered]);

  const activeFilterCount =
    (filterJenis !== "semua" ? 1 : 0) +
    (filterMember !== "semua" ? 1 : 0) +
    (filterCategory !== "semua" ? 1 : 0) +
    (dateFrom ? 1 : 0) +
    (dateTo ? 1 : 0);

  function resetFilters() {
    setQuery("");
    setFilterJenis("semua");
    setFilterMember("semua");
    setFilterCategory("semua");
    setDateFrom("");
    setDateTo("");
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-[#1C1917]">
            Semua Transaksi
          </h1>
          <p className="text-xs text-[#57534E]">
            Cari catatan atau saring berdasarkan anggota, kategori, jenis, dan
            tanggal.
          </p>
        </div>
        <Link
          href="/rutin"
          className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-2xl border border-[#15803D]/30 bg-[#DCFCE7]/70 px-3 py-2 text-xs font-extrabold text-[#15803D] transition hover:bg-[#DCFCE7]"
        >
          <Repeat className="h-3.5 w-3.5" />
          <span>Jadwal Rutin</span>
        </Link>
      </div>

      {/* Search & Filter Toggle */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#57534E]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari catatan, kategori, atau anggota..."
            className="min-h-11 w-full rounded-2xl border border-[#E7E5DF] bg-white pr-4 pl-10 text-sm text-[#1C1917] outline-none focus:border-[#15803D]"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          className={`flex min-h-11 items-center gap-1.5 rounded-2xl border px-3.5 text-xs font-bold transition ${
            showFilters || activeFilterCount > 0
              ? "border-[#15803D] bg-[#DCFCE7] text-[#15803D]"
              : "border-[#E7E5DF] bg-white text-[#1C1917]"
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" />
          <span>Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}</span>
        </button>
      </div>

      {/* Filter Drawer */}
      {showFilters && (
        <section className="space-y-3 rounded-3xl border border-[#E7E5DF] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#1C1917]">
              Saring Transaksi
            </span>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626]"
              >
                <X className="h-3.5 w-3.5" />
                Reset filter
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#F2F1EB] p-1 text-xs font-bold">
            {(["semua", "keluar", "masuk"] as const).map((j) => (
              <button
                key={j}
                type="button"
                onClick={() => setFilterJenis(j)}
                className={`rounded-lg py-1.5 capitalize transition ${
                  filterJenis === j
                    ? "bg-white text-[#15803D] shadow-2xs"
                    : "text-[#57534E]"
                }`}
              >
                {j === "semua" ? "Semua" : j === "keluar" ? "Pengeluaran" : "Pemasukan"}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#57534E]">
                Anggota
              </label>
              <select
                value={filterMember}
                onChange={(e) => setFilterMember(e.target.value)}
                className="min-h-10 w-full rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] px-3 text-xs font-semibold"
              >
                <option value="semua">Semua anggota</option>
                {members.map((m) => (
                  <option key={m.user_id} value={m.user_id}>
                    {m.profile?.nama ?? "Anggota"}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#57534E]">
                Kategori
              </label>
              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="min-h-10 w-full rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] px-3 text-xs font-semibold"
              >
                <option value="semua">Semua kategori</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nama} ({c.jenis === "keluar" ? "Keluar" : "Masuk"})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#57534E]">
                Dari Tanggal
              </label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="min-h-10 w-full rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] px-3 text-xs font-semibold"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#57534E]">
                Sampai Tanggal
              </label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="min-h-10 w-full rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] px-3 text-xs font-semibold"
              />
            </div>
          </div>
        </section>
      )}

      {/* Ringkasan Hasil Filter */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E7E5DF] bg-white px-4 py-2.5 text-xs">
        <span className="font-semibold text-[#57534E]">
          {filtered.length} transaksi ditemukan
        </span>
        <div className="flex items-center gap-3">
          <span className="tabular-rupiah font-bold text-[#15803D]">
            +{formatRupiah(totals.masuk)}
          </span>
          <span className="tabular-rupiah font-bold text-[#DC2626]">
            -{formatRupiah(totals.keluar)}
          </span>
        </div>
      </div>

      {/* Daftar Terkelompok per Tanggal */}
      {groupedByDate.length === 0 ? (
        <div className="rounded-3xl border border-[#E7E5DF] bg-white p-10 text-center text-sm text-[#57534E]">
          Tidak ada transaksi yang cocok dengan filter saat ini.
        </div>
      ) : (
        <div className="space-y-3">
          {groupedByDate.map(([tanggal, list]) => {
            const dailyKeluar = list
              .filter((t) => t.jenis === "keluar")
              .reduce((a, t) => a + Number(t.nominal), 0);
            return (
              <section
                key={tanggal}
                className="overflow-hidden rounded-3xl border border-[#E7E5DF] bg-white shadow-2xs"
              >
                <div className="flex items-center justify-between bg-[#FAFAF7] px-4 py-2 text-xs font-bold text-[#57534E]">
                  <span>{formatTanggalRelatif(tanggal)}</span>
                  {dailyKeluar > 0 && (
                    <span className="tabular-rupiah text-[#DC2626]">
                      Keluar {formatRupiah(dailyKeluar)}
                    </span>
                  )}
                </div>

                <div className="divide-y divide-[#F2F1EB] px-4">
                  {list.map((tx) => {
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
                                <Lock className="h-3 w-3 shrink-0 text-[#D97706]" />
                              )}
                              {!hidden && tx.foto_struk_path && (
                                <ImageIcon className="h-3 w-3 shrink-0 text-[#57534E]" />
                              )}
                            </div>
                            <p className="truncate text-xs text-[#57534E]">
                              {member?.profile?.nama ?? "Anggota"}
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
                            tx.jenis === "masuk"
                              ? "text-[#15803D]"
                              : "text-[#DC2626]"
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
              </section>
            );
          })}
        </div>
      )}

      <TransactionDetailModal
        transaction={selectedTx}
        onClose={() => setSelectedTx(null)}
        familyId={familyId}
        currentUserId={currentUserId}
        isAdmin={isAdmin}
        categories={categories}
        members={members}
        usageCount={usageCount}
      />
    </div>
  );
}
