"use client";

import { useState, useTransition } from "react";
import {
  Plus,
  Pencil,
  Eye,
  EyeOff,
  Check,
  X,
  Loader2,
  AlertCircle,
} from "lucide-react";
import {
  createCategoryAction,
  toggleCategoryActiveAction,
  updateCategoryAction,
} from "@/features/categories/actions";
import {
  AVAILABLE_COLORS,
  AVAILABLE_ICONS,
  getCategoryIcon,
} from "@/lib/utils/category-icons";
import type { Category, TransactionType } from "@/types/database";

interface CategoryManagerProps {
  familyId: string;
  categories: Category[];
  isAdmin: boolean;
}

export function CategoryManager({
  familyId,
  categories,
  isAdmin,
}: CategoryManagerProps) {
  const [jenis, setJenis] = useState<TransactionType>("keluar");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [nama, setNama] = useState("");
  const [ikon, setIkon] = useState("tag");
  const [warna, setWarna] = useState("#15803D");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const filtered = categories.filter((c) => c.jenis === jenis);

  function openCreate() {
    setEditingId(null);
    setNama("");
    setIkon("tag");
    setWarna("#15803D");
    setError(null);
    setShowCreate(true);
  }

  function openEdit(cat: Category) {
    setShowCreate(false);
    setEditingId(cat.id);
    setNama(cat.nama);
    setIkon(cat.ikon);
    setWarna(cat.warna);
    setError(null);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = editingId
        ? await updateCategoryAction(editingId, {
            familyId,
            nama,
            jenis,
            ikon,
            warna,
            aktif: categories.find((c) => c.id === editingId)?.aktif ?? true,
          })
        : await createCategoryAction({
            familyId,
            nama,
            jenis,
            ikon,
            warna,
          });

      if (!res.ok) {
        setError(res.error ?? "Gagal menyimpan kategori.");
        return;
      }
      setShowCreate(false);
      setEditingId(null);
    });
  }

  function handleToggle(cat: Category) {
    setError(null);
    startTransition(async () => {
      const res = await toggleCategoryActiveAction(cat.id, familyId, !cat.aktif);
      if (!res.ok) {
        setError(res.error ?? "Gagal mengubah status kategori.");
      }
    });
  }

  return (
    <section className="rounded-3xl border border-[#E7E5DF] bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-[#1C1917]">
            Kategori Transaksi
          </h2>
          <p className="text-xs text-[#57534E]">
            {isAdmin
              ? "Tambah, ubah ikon/warna, atau sembunyikan kategori keluarga."
              : "Daftar kategori aktif (hanya Admin yang dapat mengubah)."}
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={openCreate}
            className="flex items-center gap-1.5 rounded-xl bg-[#15803D] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#166534]"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah</span>
          </button>
        )}
      </div>

      <div className="mt-4 grid grid-cols-2 rounded-xl bg-[#F2F1EB] p-1 text-xs font-bold">
        <button
          type="button"
          onClick={() => {
            setJenis("keluar");
            setShowCreate(false);
            setEditingId(null);
          }}
          className={`rounded-lg py-2 transition ${
            jenis === "keluar"
              ? "bg-white text-[#1C1917] shadow-2xs"
              : "text-[#57534E]"
          }`}
        >
          Pengeluaran ({categories.filter((c) => c.jenis === "keluar").length})
        </button>
        <button
          type="button"
          onClick={() => {
            setJenis("masuk");
            setShowCreate(false);
            setEditingId(null);
          }}
          className={`rounded-lg py-2 transition ${
            jenis === "masuk"
              ? "bg-white text-[#1C1917] shadow-2xs"
              : "text-[#57534E]"
          }`}
        >
          Pemasukan ({categories.filter((c) => c.jenis === "masuk").length})
        </button>
      </div>

      {error && (
        <div className="mt-3 flex items-center gap-2 rounded-xl bg-[#FEE2E2] px-3 py-2 text-xs text-[#991B1B]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {(showCreate || editingId) && isAdmin && (
        <form
          onSubmit={handleSave}
          className="mt-4 space-y-3 rounded-2xl border border-[#15803D]/30 bg-[#DCFCE7]/30 p-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#1C1917]">
              {editingId ? "Ubah Kategori" : "Kategori Baru"}
            </h3>
            <button
              type="button"
              onClick={() => {
                setShowCreate(false);
                setEditingId(null);
              }}
              className="rounded-lg p-1 text-[#57534E] hover:bg-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <input
            type="text"
            required
            maxLength={40}
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            placeholder="Nama kategori (mis. Iuran RT, Kopi, Investasi)"
            className="min-h-11 w-full rounded-xl border border-[#E7E5DF] bg-white px-3.5 text-sm outline-none focus:border-[#15803D]"
          />

          <div>
            <p className="mb-1.5 text-xs font-semibold text-[#57534E]">
              Pilih Warna
            </p>
            <div className="flex flex-wrap gap-2">
              {AVAILABLE_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setWarna(hex)}
                  className={`h-7 w-7 rounded-full transition ${
                    warna === hex ? "scale-110 ring-2 ring-[#1C1917] ring-offset-2" : ""
                  }`}
                  style={{ backgroundColor: hex }}
                  aria-label={`Warna ${hex}`}
                />
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-semibold text-[#57534E]">
              Pilih Ikon
            </p>
            <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8">
              {AVAILABLE_ICONS.map((item) => {
                const Icon = getCategoryIcon(item.key);
                const selected = ikon === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setIkon(item.key)}
                    title={item.label}
                    className={`flex h-9 items-center justify-center rounded-xl border transition ${
                      selected
                        ? "border-[#15803D] bg-[#15803D] text-white"
                        : "border-[#E7E5DF] bg-white text-[#57534E] hover:border-[#15803D]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#15803D] px-4 text-sm font-bold text-white hover:bg-[#166534] disabled:opacity-60"
          >
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Check className="h-4 w-4" />
                <span>Simpan Kategori</span>
              </>
            )}
          </button>
        </form>
      )}

      <div className="mt-4 divide-y divide-[#F2F1EB]">
        {filtered.map((cat) => {
          const Icon = getCategoryIcon(cat.ikon);
          return (
            <div
              key={cat.id}
              className={`flex items-center justify-between gap-3 py-2.5 ${
                cat.aktif ? "" : "opacity-50"
              }`}
            >
              <div className="flex items-center gap-3">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
                  style={{ backgroundColor: cat.warna }}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-[#1C1917]">
                    {cat.nama}
                  </p>
                  {!cat.aktif && (
                    <span className="text-[11px] text-[#57534E]">
                      Disembunyikan
                    </span>
                  )}
                </div>
              </div>

              {isAdmin && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(cat)}
                    title="Ubah kategori"
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-[#57534E] hover:bg-[#F2F1EB] hover:text-[#1C1917]"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggle(cat)}
                    disabled={isPending}
                    title={cat.aktif ? "Sembunyikan" : "Tampilkan kembali"}
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-[#57534E] hover:bg-[#F2F1EB] hover:text-[#1C1917]"
                  >
                    {cat.aktif ? (
                      <Eye className="h-4 w-4" />
                    ) : (
                      <EyeOff className="h-4 w-4" />
                    )}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
