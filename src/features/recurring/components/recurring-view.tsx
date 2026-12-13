"use client";

import { useMemo, useState, useTransition } from "react";
import {
  Repeat,
  Plus,
  Play,
  Pause,
  Pencil,
  Trash2,
  Loader2,
  X,
  CheckCircle2,
  AlertCircle,
  CalendarClock,
} from "lucide-react";
import {
  createRecurringAction,
  deleteRecurringAction,
  runRecurringNowAction,
  toggleRecurringActiveAction,
  updateRecurringAction,
} from "@/features/recurring/actions";
import {
  estimateMonthlyAmount,
  formatFrequencyLabel,
} from "@/features/recurring/utils";
import { CategoryIcon } from "@/lib/utils/category-icons";
import {
  formatRupiah,
  formatTanggalID,
  getTodayWIB,
  parseDigitsToNominal,
} from "@/lib/utils/format";
import type {
  Category,
  FamilyMember,
  RecurringFrequency,
  RecurringTransactionRow,
  TransactionType,
} from "@/types/database";

interface RecurringViewProps {
  familyId: string;
  currentUserId: string;
  isAdmin: boolean;
  items: RecurringTransactionRow[];
  categories: Category[];
  members: FamilyMember[];
}

export function RecurringView({
  familyId,
  currentUserId,
  isAdmin,
  items,
  categories,
  members,
}: RecurringViewProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [jenis, setJenis] = useState<TransactionType>("keluar");
  const [nominal, setNominal] = useState(0);
  const [categoryId, setCategoryId] = useState("");
  const [frekuensi, setFrekuensi] = useState<RecurringFrequency>("bulanan");
  const [tanggalBerikutnya, setTanggalBerikutnya] = useState(getTodayWIB());
  const [catatan, setCatatan] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );
  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.user_id, m])),
    [members]
  );

  const scopedCategories = useMemo(
    () => categories.filter((c) => c.jenis === jenis && c.aktif),
    [categories, jenis]
  );

  const effectiveCategoryId = scopedCategories.some((c) => c.id === categoryId)
    ? categoryId
    : scopedCategories[0]?.id ?? "";

  const activeEstimates = useMemo(() => {
    let monthlyOut = 0;
    let monthlyIn = 0;
    let activeCount = 0;
    for (const item of items) {
      if (!item.aktif) continue;
      activeCount += 1;
      const est = estimateMonthlyAmount(Number(item.nominal), item.frekuensi);
      if (item.jenis === "keluar") monthlyOut += est;
      else monthlyIn += est;
    }
    return { activeCount, monthlyOut, monthlyIn };
  }, [items]);

  function openCreate() {
    setEditingId(null);
    setJenis("keluar");
    setNominal(0);
    setCategoryId("");
    setFrekuensi("bulanan");
    setTanggalBerikutnya(getTodayWIB());
    setCatatan("");
    setError(null);
    setFeedback(null);
    setShowForm(true);
  }

  function openEdit(item: RecurringTransactionRow) {
    setEditingId(item.id);
    setJenis(item.jenis);
    setNominal(Number(item.nominal));
    setCategoryId(item.category_id);
    setFrekuensi(item.frekuensi);
    setTanggalBerikutnya(item.tanggal_berikutnya);
    setCatatan(item.catatan ?? "");
    setError(null);
    setFeedback(null);
    setShowForm(true);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    startTransition(async () => {
      const payload = {
        familyId,
        jenis,
        nominal,
        categoryId: effectiveCategoryId,
        catatan: catatan.trim() || null,
        frekuensi,
        tanggalBerikutnya,
      };
      const res = editingId
        ? await updateRecurringAction(editingId, payload)
        : await createRecurringAction(payload);

      if (!res.ok) {
        setError(res.error ?? "Gagal menyimpan transaksi rutin.");
        return;
      }
      setShowForm(false);
      setEditingId(null);
      setFeedback(
        editingId
          ? "Template transaksi rutin diperbarui."
          : "Transaksi rutin berhasil ditambahkan — akan tercatat otomatis sesuai jadwal."
      );
    });
  }

  function handleRunNow(item: RecurringTransactionRow) {
    setError(null);
    setFeedback(null);
    startTransition(async () => {
      const res = await runRecurringNowAction(item.id, familyId);
      if (!res.ok) {
        setError(res.error ?? "Gagal mencatat transaksi.");
        return;
      }
      setFeedback(
        `Berhasil dicatat untuk hari ini & jadwal berikutnya sudah dimajukan.`
      );
    });
  }

  function handleToggle(item: RecurringTransactionRow) {
    setError(null);
    startTransition(async () => {
      const res = await toggleRecurringActiveAction(
        item.id,
        familyId,
        !item.aktif
      );
      if (!res.ok) setError(res.error ?? "Gagal mengubah status.");
    });
  }

  function handleDelete(id: string) {
    setError(null);
    startTransition(async () => {
      const res = await deleteRecurringAction(id, familyId);
      if (!res.ok) setError(res.error ?? "Gagal menghapus template.");
      else setFeedback("Template transaksi rutin dihapus.");
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-extrabold text-[#1C1917]">
            Transaksi Berulang
          </h1>
          <p className="text-xs text-[#57534E]">
            Tagihan &amp; pemasukan rutin tercatat otomatis pukul 06.00 WIB saat
            jatuh tempo.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#15803D] px-3.5 text-xs font-bold text-white shadow-2xs hover:bg-[#166534]"
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Rutin</span>
        </button>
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

      {/* Estimasi Rutin Bulanan */}
      <section className="grid grid-cols-2 gap-3">
        <div className="rounded-3xl border border-[#E7E5DF] bg-white p-4 shadow-2xs">
          <p className="text-[11px] font-semibold text-[#57534E]">
            Estimasi Pengeluaran Rutin / Bln
          </p>
          <p className="tabular-rupiah mt-1 text-lg font-extrabold text-[#DC2626]">
            {formatRupiah(activeEstimates.monthlyOut)}
          </p>
          <p className="mt-0.5 text-[11px] text-[#57534E]">
            {activeEstimates.activeCount} jadwal aktif
          </p>
        </div>
        <div className="rounded-3xl border border-[#E7E5DF] bg-white p-4 shadow-2xs">
          <p className="text-[11px] font-semibold text-[#57534E]">
            Estimasi Pemasukan Rutin / Bln
          </p>
          <p className="tabular-rupiah mt-1 text-lg font-extrabold text-[#15803D]">
            {formatRupiah(activeEstimates.monthlyIn)}
          </p>
          <p className="mt-0.5 text-[11px] text-[#57534E]">
            Otomatis 06.00 WIB
          </p>
        </div>
      </section>

      {/* Form Tambah / Ubah */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-3xl border border-[#15803D]/30 bg-white p-5 shadow-xs"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#1C1917]">
              {editingId ? "Ubah Transaksi Rutin" : "Template Rutin Baru"}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg p-1 text-[#57534E] hover:bg-[#F2F1EB]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 rounded-xl bg-[#F2F1EB] p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setJenis("keluar");
                setCategoryId("");
              }}
              className={`rounded-lg py-2 transition ${
                jenis === "keluar"
                  ? "bg-[#DC2626] text-white"
                  : "text-[#57534E]"
              }`}
            >
              Pengeluaran
            </button>
            <button
              type="button"
              onClick={() => {
                setJenis("masuk");
                setCategoryId("");
              }}
              className={`rounded-lg py-2 transition ${
                jenis === "masuk"
                  ? "bg-[#15803D] text-white"
                  : "text-[#57534E]"
              }`}
            >
              Pemasukan
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#57534E]">
                Nominal (Rupiah)
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                value={nominal > 0 ? formatRupiah(nominal) : ""}
                onChange={(e) =>
                  setNominal(parseDigitsToNominal(e.target.value))
                }
                placeholder="Rp350.000"
                className="tabular-rupiah min-h-11 w-full rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] px-3.5 text-sm font-extrabold outline-none focus:border-[#15803D] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#57534E]">
                Kategori
              </label>
              <select
                value={effectiveCategoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] px-3 text-xs font-semibold"
              >
                {scopedCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nama}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#57534E]">
                Frekuensi
              </label>
              <select
                value={frekuensi}
                onChange={(e) =>
                  setFrekuensi(e.target.value as RecurringFrequency)
                }
                className="min-h-11 w-full rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] px-3 text-xs font-semibold"
              >
                <option value="bulanan">Setiap Bulan</option>
                <option value="mingguan">Setiap Minggu</option>
                <option value="harian">Setiap Hari</option>
                <option value="tahunan">Setiap Tahun</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#57534E]">
                Tanggal Jatuh Tempo Berikutnya
              </label>
              <input
                type="date"
                required
                value={tanggalBerikutnya}
                onChange={(e) => setTanggalBerikutnya(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] px-3 text-xs font-semibold"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#57534E]">
              Catatan (opsional)
            </label>
            <input
              type="text"
              maxLength={280}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Contoh: Tagihan WiFi IndiHome, Iuran sampah RT, Cicilan motor"
              className="min-h-11 w-full rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] px-3.5 text-xs font-medium outline-none focus:border-[#15803D] focus:bg-white"
            />
          </div>

          <button
            type="submit"
            disabled={isPending || nominal <= 0}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[#15803D] text-sm font-bold text-white hover:bg-[#166534] disabled:opacity-60"
          >
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <span>Simpan Jadwal Rutin</span>
            )}
          </button>
        </form>
      )}

      {/* Daftar Template Rutin */}
      {items.length === 0 ? (
        <section className="rounded-3xl border border-[#E7E5DF] bg-white p-8 text-center shadow-xs">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#15803D]">
            <Repeat className="h-7 w-7" />
          </div>
          <h2 className="text-base font-bold text-[#1C1917]">
            Belum Ada Transaksi Berulang
          </h2>
          <p className="mt-1 text-xs text-[#57534E]">
            Tambahkan tagihan listrik, WiFi, iuran sampah, cicilan, atau gaji
            bulanan agar otomatis tercatat tanpa perlu mengetik ulang.
          </p>
        </section>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const cat = categoryMap.get(item.category_id);
            const owner = memberMap.get(item.user_id)?.profile?.nama ?? "Anggota";
            const canManage = item.user_id === currentUserId || isAdmin;

            return (
              <section
                key={item.id}
                className={`rounded-3xl border border-[#E7E5DF] bg-white p-4 shadow-2xs ${
                  item.aktif ? "" : "opacity-60"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-white"
                      style={{ backgroundColor: cat?.warna ?? "#15803D" }}
                    >
                      <CategoryIcon
                        name={cat?.ikon ?? "tag"}
                        className="h-5 w-5"
                      />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-sm font-bold text-[#1C1917]">
                          {cat?.nama ?? "Kategori"}
                        </p>
                        <span className="rounded-full bg-[#F2F1EB] px-2 py-0.5 text-[10px] font-bold text-[#57534E]">
                          {formatFrequencyLabel(item.frekuensi)}
                        </span>
                        {!item.aktif && (
                          <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-bold text-[#92400E]">
                            Dijeda
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-[#57534E]">
                        {owner}
                        {item.catatan ? ` · ${item.catatan}` : ""}
                      </p>
                      <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#15803D]">
                        <CalendarClock className="h-3.5 w-3.5" />
                        <span>
                          Berikutnya: {formatTanggalID(item.tanggal_berikutnya)}
                        </span>
                      </p>
                    </div>
                  </div>

                  <span
                    className={`tabular-rupiah shrink-0 text-sm font-extrabold ${
                      item.jenis === "masuk"
                        ? "text-[#15803D]"
                        : "text-[#DC2626]"
                    }`}
                  >
                    {formatRupiah(Number(item.nominal), {
                      showSign: true,
                      jenis: item.jenis,
                    })}
                  </span>
                </div>

                {canManage && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F2F1EB] pt-3">
                    <button
                      type="button"
                      onClick={() => handleRunNow(item)}
                      disabled={isPending}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[#DCFCE7] px-3 text-xs font-bold text-[#15803D] hover:bg-[#BBF7D0]"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Catat Sekarang</span>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleToggle(item)}
                        disabled={isPending}
                        title={item.aktif ? "Jeda otomatis" : "Aktifkan lagi"}
                        className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#E7E5DF] px-2.5 text-xs font-semibold text-[#57534E] hover:bg-[#FAFAF7]"
                      >
                        {item.aktif ? (
                          <>
                            <Pause className="h-3.5 w-3.5" />
                            <span>Jeda</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-3.5 w-3.5" />
                            <span>Aktifkan</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        title="Ubah jadwal"
                        className="flex h-9 w-9 items-center justify-center rounded-xl text-[#57534E] hover:bg-[#F2F1EB]"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        disabled={isPending}
                        title="Hapus jadwal"
                        className="flex h-9 w-9 items-center justify-center rounded-xl text-[#DC2626] hover:bg-[#FEE2E2]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
