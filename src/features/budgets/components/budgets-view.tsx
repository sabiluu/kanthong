"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Copy,
  Pencil,
  Trash2,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  X,
  PiggyBank,
} from "lucide-react";
import {
  copyBudgetsToNextMonthAction,
  deleteBudgetAction,
  upsertBudgetAction,
} from "@/features/budgets/actions";
import { CategoryIcon } from "@/lib/utils/category-icons";
import {
  formatBulanID,
  formatRupiah,
  parseDigitsToNominal,
} from "@/lib/utils/format";
import type { BudgetRow, Category } from "@/types/database";

interface BudgetsViewProps {
  familyId: string;
  selectedMonth: string;
  isAdmin: boolean;
  categories: Category[];
  budgets: BudgetRow[];
  spentByCategory: Record<string, number>;
}

function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split("-").map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
}

export function BudgetsView({
  familyId,
  selectedMonth,
  isAdmin,
  categories,
  budgets,
  spentByCategory,
}: BudgetsViewProps) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [categoryId, setCategoryId] = useState("");
  const [batasNominal, setBatasNominal] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.jenis === "keluar" && c.aktif),
    [categories]
  );

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const budgetRows = useMemo(() => {
    return budgets
      .map((b) => {
        const cat = categoryMap.get(b.category_id);
        const limit = Number(b.batas_nominal);
        const spent = spentByCategory[b.category_id] ?? 0;
        const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
        return {
          ...b,
          limit,
          spent,
          remaining: limit - spent,
          pct,
          category: cat,
        };
      })
      .sort((a, b) => b.pct - a.pct);
  }, [budgets, categoryMap, spentByCategory]);

  const totals = useMemo(() => {
    const totalLimit = budgetRows.reduce((s, r) => s + r.limit, 0);
    const totalSpent = budgetRows.reduce((s, r) => s + r.spent, 0);
    const overallPct =
      totalLimit > 0 ? Math.round((totalSpent / totalLimit) * 100) : 0;
    return { totalLimit, totalSpent, overallPct };
  }, [budgetRows]);

  const unbudgetedSpent = useMemo(() => {
    const budgetedIds = new Set(budgets.map((b) => b.category_id));
    return expenseCategories
      .filter((c) => !budgetedIds.has(c.id) && (spentByCategory[c.id] ?? 0) > 0)
      .map((c) => ({ category: c, spent: spentByCategory[c.id] ?? 0 }))
      .sort((a, b) => b.spent - a.spent);
  }, [budgets, expenseCategories, spentByCategory]);

  function openNewForm(prefillCategoryId?: string) {
    const budgetedIds = new Set(budgets.map((b) => b.category_id));
    const defaultCat =
      prefillCategoryId ??
      expenseCategories.find((c) => !budgetedIds.has(c.id))?.id ??
      expenseCategories[0]?.id ??
      "";
    setCategoryId(defaultCat);
    setBatasNominal(0);
    setError(null);
    setFeedback(null);
    setShowForm(true);
  }

  function openEditForm(b: BudgetRow) {
    setCategoryId(b.category_id);
    setBatasNominal(Number(b.batas_nominal));
    setError(null);
    setFeedback(null);
    setShowForm(true);
  }

  function handleSaveBudget(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    startTransition(async () => {
      const res = await upsertBudgetAction({
        familyId,
        categoryId,
        bulan: selectedMonth,
        batasNominal,
      });
      if (!res.ok) {
        setError(res.error ?? "Gagal menyimpan anggaran.");
        return;
      }
      setShowForm(false);
      setFeedback("Anggaran bulanan berhasil disimpan.");
    });
  }

  function handleDeleteBudget(id: string) {
    setError(null);
    setFeedback(null);
    startTransition(async () => {
      const res = await deleteBudgetAction(id, familyId);
      if (!res.ok) setError(res.error ?? "Gagal menghapus anggaran.");
      else setFeedback("Anggaran kategori dihapus.");
    });
  }

  function handleCopyNextMonth() {
    setError(null);
    setFeedback(null);
    startTransition(async () => {
      const res = await copyBudgetsToNextMonthAction(familyId, selectedMonth);
      if (!res.ok || !res.data) {
        setError(res.error ?? "Gagal menyalin anggaran.");
        return;
      }
      const targetLabel = formatBulanID(res.data.targetMonth);
      setFeedback(
        res.data.copiedCount > 0
          ? `${res.data.copiedCount} anggaran berhasil disalin ke ${targetLabel}.`
          : `Semua anggaran untuk ${targetLabel} sudah ada sebelumnya.`
      );
    });
  }

  return (
    <div className="space-y-4">
      {/* Header + Month Picker */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-extrabold text-[#1C1917]">
            Anggaran Bulanan
          </h1>
          <p className="text-xs text-[#57534E]">
            Pantau batas belanja tiap kategori — notifikasi otomatis di 80% &amp;
            100%.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-2xl border border-[#E7E5DF] bg-white px-2 py-1 text-xs font-bold text-[#1C1917]">
          <button
            type="button"
            aria-label="Bulan sebelumnya"
            onClick={() =>
              router.push(`/anggaran?bulan=${shiftMonth(selectedMonth, -1)}`)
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
              router.push(`/anggaran?bulan=${shiftMonth(selectedMonth, 1)}`)
            }
            className="flex h-8 w-8 items-center justify-center rounded-xl hover:bg-[#F2F1EB]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#FECACA] bg-[#FEE2E2] p-3.5 text-xs text-[#991B1B]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#BBF7D0] bg-[#DCFCE7] p-3.5 text-xs text-[#166534]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Ringkasan Total Anggaran */}
      <section className="rounded-3xl border border-[#E7E5DF] bg-white p-5 shadow-xs">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#57534E]">
              Total Pemakaian Anggaran · {formatBulanID(selectedMonth)}
            </p>
            <p className="tabular-rupiah mt-1 text-2xl font-extrabold text-[#1C1917]">
              {formatRupiah(totals.totalSpent)}{" "}
              <span className="text-sm font-semibold text-[#57534E]">
                / {formatRupiah(totals.totalLimit)}
              </span>
            </p>
          </div>
          <span
            className={`rounded-2xl px-3 py-1.5 text-sm font-extrabold ${
              totals.overallPct >= 100
                ? "bg-[#FEE2E2] text-[#DC2626]"
                : totals.overallPct >= 80
                  ? "bg-[#FEF3C7] text-[#92400E]"
                  : "bg-[#DCFCE7] text-[#15803D]"
            }`}
          >
            {totals.overallPct}%
          </span>
        </div>

        <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-[#F2F1EB]">
          <div
            className={`h-full rounded-full transition-all ${
              totals.overallPct >= 100
                ? "bg-[#DC2626]"
                : totals.overallPct >= 80
                  ? "bg-[#D97706]"
                  : "bg-[#15803D]"
            }`}
            style={{ width: `${Math.min(totals.overallPct, 100)}%` }}
          />
        </div>

        {isAdmin && (
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => openNewForm()}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#15803D] px-4 text-xs font-bold text-white shadow-2xs hover:bg-[#166534]"
            >
              <Plus className="h-4 w-4" />
              <span>Atur Anggaran</span>
            </button>

            {budgetRows.length > 0 && (
              <button
                type="button"
                onClick={handleCopyNextMonth}
                disabled={isPending}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] px-3.5 text-xs font-bold text-[#1C1917] hover:bg-[#F2F1EB] disabled:opacity-60"
              >
                {isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-[#15803D]" />
                )}
                <span>Salin ke Bulan Berikutnya</span>
              </button>
            )}
          </div>
        )}
      </section>

      {/* Form Tambah / Edit Anggaran (Admin) */}
      {isAdmin && showForm && (
        <form
          onSubmit={handleSaveBudget}
          className="space-y-3 rounded-3xl border border-[#15803D]/30 bg-white p-5 shadow-xs"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#1C1917]">
              Atur Batas Anggaran · {formatBulanID(selectedMonth)}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg p-1 text-[#57534E] hover:bg-[#F2F1EB]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#57534E]">
              Kategori Pengeluaran
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] px-3 text-sm font-semibold"
            >
              {expenseCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nama}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#57534E]">
              Batas Anggaran per Bulan (Rupiah)
            </label>
            <input
              type="text"
              inputMode="numeric"
              required
              value={batasNominal > 0 ? formatRupiah(batasNominal) : ""}
              onChange={(e) =>
                setBatasNominal(parseDigitsToNominal(e.target.value))
              }
              placeholder="Contoh: Rp2.000.000"
              className="tabular-rupiah min-h-12 w-full rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] px-4 text-lg font-extrabold outline-none focus:border-[#15803D] focus:bg-white"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[500_000, 1_000_000, 1_500_000, 2_000_000, 3_000_000].map(
                (preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setBatasNominal(preset)}
                    className="rounded-full border border-[#E7E5DF] bg-[#FAFAF7] px-3 py-1 text-[11px] font-semibold text-[#1C1917] hover:border-[#15803D] hover:bg-[#DCFCE7]/40"
                  >
                    {formatRupiah(preset)}
                  </button>
                )
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={isPending || batasNominal <= 0}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[#15803D] text-sm font-bold text-white hover:bg-[#166534] disabled:opacity-60"
          >
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <span>Simpan Anggaran</span>
            )}
          </button>
        </form>
      )}

      {/* Daftar Progress Bar per Kategori */}
      {budgetRows.length === 0 ? (
        <section className="rounded-3xl border border-[#E7E5DF] bg-white p-8 text-center shadow-xs">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#15803D]">
            <PiggyBank className="h-7 w-7" />
          </div>
          <h2 className="text-base font-bold text-[#1C1917]">
            Belum Ada Anggaran di {formatBulanID(selectedMonth)}
          </h2>
          <p className="mt-1 text-xs text-[#57534E]">
            {isAdmin
              ? "Tetapkan batas belanja per kategori agar keluarga tahu kapan harus mengerem pengeluaran."
              : "Admin keluarga belum menetapkan anggaran untuk bulan ini."}
          </p>
        </section>
      ) : (
        <div className="space-y-3">
          {budgetRows.map((row) => {
            const isOver = row.pct >= 100;
            const isWarning = row.pct >= 80 && !isOver;
            return (
              <section
                key={row.id}
                className="rounded-3xl border border-[#E7E5DF] bg-white p-4 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-white"
                      style={{
                        backgroundColor: row.category?.warna ?? "#15803D",
                      }}
                    >
                      <CategoryIcon
                        name={row.category?.ikon ?? "tag"}
                        className="h-5 w-5"
                      />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#1C1917]">
                        {row.category?.nama ?? "Kategori"}
                      </p>
                      <p className="tabular-rupiah text-xs text-[#57534E]">
                        Terpakai{" "}
                        <strong className="text-[#1C1917]">
                          {formatRupiah(row.spent)}
                        </strong>{" "}
                        dari {formatRupiah(row.limit)}
                      </p>
                    </div>
                  </div>

                  {isAdmin && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditForm(row)}
                        title="Ubah batas anggaran"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[#57534E] hover:bg-[#F2F1EB]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBudget(row.id)}
                        disabled={isPending}
                        title="Hapus anggaran"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[#DC2626] hover:bg-[#FEE2E2]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#F2F1EB]">
                  <div
                    className={`h-full rounded-full transition-all ${
                      isOver
                        ? "bg-[#DC2626]"
                        : isWarning
                          ? "bg-[#D97706]"
                          : "bg-[#15803D]"
                    }`}
                    style={{ width: `${Math.min(row.pct, 100)}%` }}
                  />
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      isOver
                        ? "bg-[#FEE2E2] text-[#DC2626]"
                        : isWarning
                          ? "bg-[#FEF3C7] text-[#92400E]"
                          : "bg-[#DCFCE7] text-[#15803D]"
                    }`}
                  >
                    {(isOver || isWarning) && (
                      <AlertTriangle className="h-3 w-3" />
                    )}
                    {isOver
                      ? `Melebihi batas (${row.pct}%)`
                      : isWarning
                        ? `Mendekati batas (${row.pct}%)`
                        : `Aman (${row.pct}%)`}
                  </span>

                  <span
                    className={`tabular-rupiah font-semibold ${
                      row.remaining < 0 ? "text-[#DC2626]" : "text-[#57534E]"
                    }`}
                  >
                    {row.remaining < 0
                      ? `Lebih ${formatRupiah(Math.abs(row.remaining))}`
                      : `Sisa ${formatRupiah(row.remaining)}`}
                  </span>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Kategori dengan pengeluaran tapi belum diberi batas anggaran */}
      {unbudgetedSpent.length > 0 && (
        <section className="rounded-3xl border border-[#E7E5DF] bg-white p-5 shadow-2xs">
          <h2 className="text-sm font-bold text-[#1C1917]">
            Pengeluaran Belum Dianggarkan
          </h2>
          <p className="mt-0.5 text-xs text-[#57534E]">
            Kategori berikut memiliki transaksi bulan ini tetapi belum dipasang
            batas anggaran.
          </p>

          <div className="mt-3 divide-y divide-[#F2F1EB]">
            {unbudgetedSpent.map(({ category, spent }) => (
              <div
                key={category.id}
                className="flex items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="flex h-8 w-8 items-center justify-center rounded-xl text-white"
                    style={{ backgroundColor: category.warna }}
                  >
                    <CategoryIcon name={category.ikon} className="h-4 w-4" />
                  </span>
                  <span className="font-bold text-[#1C1917]">
                    {category.nama}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="tabular-rupiah font-bold text-[#DC2626]">
                    {formatRupiah(spent)}
                  </span>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => openNewForm(category.id)}
                      className="rounded-lg bg-[#DCFCE7] px-2.5 py-1 text-[11px] font-bold text-[#15803D]"
                    >
                      + Batasi
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
