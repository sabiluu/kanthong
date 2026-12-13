"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import {
  X,
  Camera,
  Image as ImageIcon,
  Loader2,
  Sparkles,
  AlertTriangle,
  Check,
  RotateCcw,
  Lock,
  Split,
  AlertCircle,
} from "lucide-react";
import { compressReceiptImage } from "@/lib/utils/image-compress";
import { createScannedTransactionsAction } from "@/features/transactions/actions";
import { formatRupiah, getTodayWIB, parseDigitsToNominal } from "@/lib/utils/format";
import type {
  ReceiptCrossCheck,
  ReceiptExtraction,
} from "@/lib/ai/receipt-schema";
import type { Category } from "@/types/database";

interface ScanReceiptSheetProps {
  open: boolean;
  onClose: () => void;
  familyId: string;
  categories: Category[];
  onSaved?: () => void;
}

interface ScanResponse {
  storagePath: string;
  extraction: ReceiptExtraction;
  crossCheck: ReceiptCrossCheck;
  modelUsed: string;
  latencyMs: number;
  remainingQuota: number;
  dailyLimit: number;
  error?: string;
}

interface EditableSplitRow {
  id: string;
  categoryId: string;
  nominal: number;
  catatan: string;
}

type Step = "pick" | "scanning" | "review";

export function ScanReceiptSheet({
  open,
  onClose,
  familyId,
  categories,
  onSaved,
}: ScanReceiptSheetProps) {
  const [step, setStep] = useState<Step>("pick");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<ScanResponse | null>(null);

  // Editable review state
  const [nominal, setNominal] = useState<number>(0);
  const [namaToko, setNamaToko] = useState<string>("");
  const [tanggal, setTanggal] = useState<string>(getTodayWIB());
  const [categoryId, setCategoryId] = useState<string>("");
  const [pribadi, setPribadi] = useState<boolean>(false);
  const [splitEnabled, setSplitEnabled] = useState<boolean>(false);
  const [splitRows, setSplitRows] = useState<EditableSplitRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.jenis === "keluar" && c.aktif),
    [categories]
  );

  if (!open) return null;

  function resetToPicker() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setScanResult(null);
    setSplitEnabled(false);
    setSplitRows([]);
    setError(null);
    setStep("pick");
  }

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;

    setError(null);
    const localUrl = URL.createObjectURL(rawFile);
    setPreviewUrl(localUrl);
    setStep("scanning");

    try {
      const compressed = await compressReceiptImage(rawFile, 1500, 0.82);
      const formData = new FormData();
      formData.append("file", compressed);
      formData.append("familyId", familyId);

      const res = await fetch("/api/scan-receipt", {
        method: "POST",
        body: formData,
      });

      const json = (await res.json()) as ScanResponse;
      if (!res.ok) {
        throw new Error(json.error ?? "Gagal membaca nota.");
      }

      setScanResult(json);
      setNominal(
        json.extraction.total && json.extraction.total > 0
          ? Math.round(json.extraction.total)
          : 0
      );
      setNamaToko(json.extraction.nama_toko || "");
      setTanggal(
        json.extraction.tanggal && /^\d{4}-\d{2}-\d{2}$/.test(json.extraction.tanggal)
          ? json.extraction.tanggal
          : getTodayWIB()
      );
      setCategoryId(
        json.crossCheck.matchedCategoryId || expenseCategories[0]?.id || ""
      );

      if (json.crossCheck.splitSuggestions.length >= 2) {
        setSplitRows(
          json.crossCheck.splitSuggestions.map((s, idx) => ({
            id: `${s.categoryId}-${idx}`,
            categoryId: s.categoryId,
            nominal: s.nominal,
            catatan: [json.extraction.nama_toko, s.itemsSummary]
              .filter(Boolean)
              .join(" · "),
          }))
        );
      } else {
        setSplitRows([]);
      }
      setSplitEnabled(false);
      setStep("review");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal membaca nota. Silakan coba lagi."
      );
      setStep("pick");
    } finally {
      if (cameraInputRef.current) cameraInputRef.current.value = "";
      if (galleryInputRef.current) galleryInputRef.current.value = "";
    }
  }

  function handleSave() {
    if (!scanResult) return;
    setError(null);

    const aiOrig = scanResult.extraction;
    const origTotal = aiOrig.total ? Math.round(aiOrig.total) : 0;
    const origDate = aiOrig.tanggal ?? getTodayWIB();
    const origCat = scanResult.crossCheck.matchedCategoryId;

    const entries =
      splitEnabled && splitRows.length >= 2
        ? splitRows.map((row) => ({
            nominal: row.nominal,
            categoryId: row.categoryId,
            catatan: row.catatan.trim() || namaToko.trim() || null,
          }))
        : [
            {
              nominal,
              categoryId,
              catatan: namaToko.trim() || null,
            },
          ];

    if (entries.some((item) => item.nominal <= 0 || !item.categoryId)) {
      setError("Pastikan semua nominal lebih dari Rp0 dan kategori sudah dipilih.");
      return;
    }

    const totalSaved = entries.reduce((acc, e) => acc + e.nominal, 0);
    const dikoreksiPengguna =
      totalSaved !== origTotal ||
      tanggal !== origDate ||
      (!splitEnabled && categoryId !== origCat) ||
      namaToko.trim() !== (aiOrig.nama_toko || "").trim();

    startTransition(async () => {
      const res = await createScannedTransactionsAction({
        familyId,
        tanggal,
        fotoStrukPath: scanResult.storagePath,
        pribadi,
        hasilAi: aiOrig as unknown as Record<string, unknown>,
        dikoreksiPengguna,
        entries,
      });

      if (!res.ok) {
        setError(res.error ?? "Gagal menyimpan transaksi.");
        return;
      }

      if (previewUrl) URL.revokeObjectURL(previewUrl);
      onSaved?.();
      onClose();
    });
  }

  const needsReview = scanResult?.crossCheck.needsReviewFields ?? [];
  const splitSum = splitRows.reduce((acc, r) => acc + r.nominal, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Scan Nota Otomatis"
    >
      <div className="flex max-h-[95dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-[#FAFAF7] shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E7E5DF] bg-white px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#D97706]">
              <Sparkles className="h-4 w-4" />
            </span>
            <h2 className="text-base font-extrabold text-[#1C1917]">
              {step === "review" ? "Cek Hasil Scan Nota" : "Scan Nota Otomatis"}
            </h2>
          </div>

          <div className="flex items-center gap-1">
            {step === "review" && (
              <button
                type="button"
                onClick={resetToPicker}
                className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#15803D] hover:bg-[#DCFCE7]/50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Foto Ulang</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="flex h-9 w-9 items-center justify-center rounded-full text-[#57534E] hover:bg-[#F2F1EB]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {error && (
            <div className="flex items-start gap-2 rounded-2xl border border-[#FECACA] bg-[#FEE2E2] p-3.5 text-xs text-[#991B1B]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Hidden File Inputs */}
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileSelected}
            className="hidden"
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileSelected}
            className="hidden"
          />

          {/* STEP 1: PICKER */}
          {step === "pick" && (
            <div className="space-y-4">
              <div className="rounded-3xl border border-[#E7E5DF] bg-white p-5 text-center shadow-2xs">
                <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-3xl bg-[#DCFCE7] text-[#15803D]">
                  <Camera className="h-8 w-8" />
                </div>
                <h3 className="text-base font-extrabold text-[#1C1917]">
                  Foto Nota, Langsung Terisi Otomatis
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#57534E]">
                  AI akan membaca nama toko, tanggal, total belanja, daftar
                  barang, dan menyarankan kategori. Anda tetap mengecek sebelum
                  menyimpan.
                </p>

                <div className="mt-5 space-y-2.5">
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="flex min-h-14 w-full items-center justify-center gap-2.5 rounded-2xl bg-[#15803D] px-5 text-base font-bold text-white shadow-sm hover:bg-[#166534] active:scale-[0.99]"
                  >
                    <Camera className="h-5 w-5" />
                    <span>Ambil Foto Nota</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-[#E7E5DF] bg-[#FAFAF7] px-5 text-sm font-bold text-[#1C1917] hover:bg-[#F2F1EB]"
                  >
                    <ImageIcon className="h-4 w-4 text-[#57534E]" />
                    <span>Pilih dari Galeri / Screenshot</span>
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E7E5DF] bg-white p-4 text-xs text-[#57534E]">
                <p className="font-bold text-[#1C1917]">Nota yang didukung:</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4">
                  <li>Struk kasir minimarket, supermarket, SPBU, dan restoran</li>
                  <li>Nota tulisan tangan warung, pasar, atau toko bangunan</li>
                  <li>Tagihan listrik PLN / PDAM</li>
                  <li>Screenshot bukti bayar QRIS, e-wallet, atau transfer bank</li>
                </ul>
              </div>
            </div>
          )}

          {/* STEP 2: SCANNING */}
          {step === "scanning" && (
            <div className="space-y-4 py-6 text-center">
              {previewUrl && (
                <div className="relative mx-auto w-48 overflow-hidden rounded-2xl border-2 border-[#15803D] shadow-md">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt="Pratinjau nota"
                    className="h-60 w-full object-cover opacity-85"
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/25">
                    <Loader2 className="h-10 w-10 animate-spin text-white" />
                  </div>
                </div>
              )}
              <div>
                <p className="text-base font-extrabold text-[#1C1917]">
                  Sedang membaca nota...
                </p>
                <p className="mt-1 text-xs text-[#57534E]">
                  Mengenali toko, tanggal, daftar barang, dan total pembayaran.
                </p>
              </div>
            </div>
          )}

          {/* STEP 3: REVIEW & KONFIRMASI */}
          {step === "review" && scanResult && (
            <div className="space-y-3.5">
              {/* Thumbnail & Meta */}
              <div className="flex items-center gap-3 rounded-2xl border border-[#E7E5DF] bg-white p-3">
                {previewUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewUrl}
                    alt="Foto nota"
                    className="h-16 w-14 shrink-0 rounded-xl object-cover ring-1 ring-[#E7E5DF]"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-bold text-[#15803D]">
                      <Sparkles className="h-3 w-3" />
                      {(scanResult.latencyMs / 1000).toFixed(1)} dtk
                    </span>
                    <span className="rounded-full bg-[#F2F1EB] px-2.5 py-0.5 text-[11px] font-semibold text-[#57534E]">
                      Keyakinan: {scanResult.extraction.tingkat_keyakinan}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#57534E]">
                    Foto nota otomatis dilampirkan · Sisa kuota hari ini:{" "}
                    <strong>
                      {scanResult.remainingQuota}/{scanResult.dailyLimit}
                    </strong>
                  </p>
                </div>
              </div>

              {/* Warning Banner jika ada kolom perlu dicek */}
              {scanResult.crossCheck.warningMessage && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-[#F59E0B]/50 bg-[#FEF3C7] p-3.5 text-xs text-[#92400E]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
                  <span>{scanResult.crossCheck.warningMessage}</span>
                </div>
              )}

              {/* Form Utama (atau Mode Pecah Kategori) */}
              <div className="space-y-3 rounded-3xl border border-[#E7E5DF] bg-white p-4">
                {!splitEnabled && (
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs font-bold text-[#57534E]">
                        Total Belanja (Rupiah)
                      </label>
                      {needsReview.includes("total") && (
                        <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-bold text-[#92400E]">
                          Perlu dicek
                        </span>
                      )}
                    </div>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={nominal > 0 ? formatRupiah(nominal) : ""}
                      onChange={(e) =>
                        setNominal(parseDigitsToNominal(e.target.value))
                      }
                      placeholder="Rp0"
                      className={`tabular-rupiah min-h-13 w-full rounded-2xl px-4 text-2xl font-extrabold outline-none transition ${
                        needsReview.includes("total")
                          ? "border-2 border-[#D97706] bg-[#FEF3C7]/35 text-[#1C1917]"
                          : "border border-[#E7E5DF] bg-[#FAFAF7] text-[#1C1917] focus:border-[#15803D] focus:bg-white"
                      }`}
                    />
                  </div>
                )}

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs font-bold text-[#57534E]">
                      Nama Toko / Catatan
                    </label>
                    {needsReview.includes("nama_toko") && (
                      <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-bold text-[#92400E]">
                        Perlu dicek
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={namaToko}
                    onChange={(e) => setNamaToko(e.target.value)}
                    placeholder="Nama toko atau catatan belanja"
                    className={`min-h-11 w-full rounded-xl px-3.5 text-sm font-medium outline-none ${
                      needsReview.includes("nama_toko")
                        ? "border-2 border-[#D97706] bg-[#FEF3C7]/30"
                        : "border border-[#E7E5DF] bg-[#FAFAF7] focus:border-[#15803D] focus:bg-white"
                    }`}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs font-bold text-[#57534E]">
                        Tanggal
                      </label>
                      {needsReview.includes("tanggal") && (
                        <span className="rounded-full bg-[#FEF3C7] px-1.5 py-0.5 text-[10px] font-bold text-[#92400E]">
                          Cek
                        </span>
                      )}
                    </div>
                    <input
                      type="date"
                      value={tanggal}
                      onChange={(e) => setTanggal(e.target.value)}
                      className={`min-h-11 w-full rounded-xl px-3 text-xs font-semibold outline-none ${
                        needsReview.includes("tanggal")
                          ? "border-2 border-[#D97706] bg-[#FEF3C7]/30"
                          : "border border-[#E7E5DF] bg-[#FAFAF7]"
                      }`}
                    />
                  </div>

                  {!splitEnabled && (
                    <div>
                      <label className="mb-1 block text-xs font-bold text-[#57534E]">
                        Kategori
                      </label>
                      <select
                        value={categoryId}
                        onChange={(e) => setCategoryId(e.target.value)}
                        className="min-h-11 w-full rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] px-3 text-xs font-semibold outline-none focus:border-[#15803D]"
                      >
                        {expenseCategories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nama}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <label className="flex cursor-pointer items-center justify-between rounded-xl bg-[#FAFAF7] px-3.5 py-2.5 text-xs font-semibold text-[#57534E]">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5 text-[#D97706]" />
                    Tandai sebagai Transaksi Pribadi
                  </span>
                  <input
                    type="checkbox"
                    checked={pribadi}
                    onChange={(e) => setPribadi(e.target.checked)}
                    className="h-4 w-4 accent-[#15803D]"
                  />
                </label>
              </div>

              {/* Opsi Pecah Nota Multi-Kategori (PRD 14) */}
              {splitRows.length >= 2 && (
                <div className="rounded-3xl border border-[#BBF7D0] bg-white p-4">
                  <label className="flex cursor-pointer items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Split className="h-4 w-4 text-[#15803D]" />
                      <div>
                        <p className="text-xs font-bold text-[#1C1917]">
                          Pecah nota sesuai kategori ({splitRows.length} transaksi)
                        </p>
                        <p className="text-[11px] text-[#57534E]">
                          Nota berisi barang dari beberapa kategori berbeda.
                        </p>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={splitEnabled}
                      onChange={(e) => setSplitEnabled(e.target.checked)}
                      className="h-5 w-5 accent-[#15803D]"
                    />
                  </label>

                  {splitEnabled && (
                    <div className="mt-3 space-y-2.5 border-t border-[#F2F1EB] pt-3">
                      {splitRows.map((row, idx) => (
                        <div
                          key={row.id}
                          className="space-y-1.5 rounded-2xl bg-[#FAFAF7] p-3"
                        >
                          <div className="grid grid-cols-2 gap-2">
                            <select
                              value={row.categoryId}
                              onChange={(e) => {
                                const val = e.target.value;
                                setSplitRows((prev) =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, categoryId: val } : r
                                  )
                                );
                              }}
                              className="min-h-10 rounded-xl border border-[#E7E5DF] bg-white px-2.5 text-xs font-bold"
                            >
                              {expenseCategories.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.nama}
                                </option>
                              ))}
                            </select>

                            <input
                              type="text"
                              inputMode="numeric"
                              value={row.nominal > 0 ? formatRupiah(row.nominal) : ""}
                              onChange={(e) => {
                                const val = parseDigitsToNominal(e.target.value);
                                setSplitRows((prev) =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, nominal: val } : r
                                  )
                                );
                              }}
                              className="tabular-rupiah min-h-10 rounded-xl border border-[#E7E5DF] bg-white px-3 text-right text-xs font-extrabold"
                            />
                          </div>
                          <input
                            type="text"
                            value={row.catatan}
                            onChange={(e) => {
                              const val = e.target.value;
                              setSplitRows((prev) =>
                                prev.map((r, i) =>
                                  i === idx ? { ...r, catatan: val } : r
                                )
                              );
                            }}
                            placeholder="Catatan untuk kategori ini"
                            className="min-h-9 w-full rounded-xl border border-[#E7E5DF] bg-white px-3 text-[11px]"
                          />
                        </div>
                      ))}

                      <div className="flex items-center justify-between px-1 text-xs font-bold">
                        <span className="text-[#57534E]">Total Pecahan</span>
                        <span className="tabular-rupiah text-[#15803D]">
                          {formatRupiah(splitSum)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Daftar Barang Terbaca */}
              {scanResult.extraction.items.length > 0 && (
                <div className="rounded-3xl border border-[#E7E5DF] bg-white p-4">
                  <p className="mb-2 text-xs font-bold text-[#1C1917]">
                    Rincian Barang Terbaca ({scanResult.extraction.items.length})
                  </p>
                  <div className="divide-y divide-[#F2F1EB]">
                    {scanResult.extraction.items.map((item, idx) => (
                      <div
                        key={`${item.nama}-${idx}`}
                        className="flex items-center justify-between gap-2 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#1C1917]">
                            {item.nama}
                          </p>
                          <span className="text-[11px] text-[#57534E]">
                            {item.kategori}
                          </span>
                        </div>
                        <span className="tabular-rupiah shrink-0 font-bold text-[#1C1917]">
                          {formatRupiah(item.harga)}
                        </span>
                      </div>
                    ))}
                  </div>
                  {(scanResult.extraction.diskon > 0 ||
                    scanResult.extraction.pajak > 0 ||
                    scanResult.extraction.biaya_layanan > 0) && (
                    <div className="mt-2 space-y-1 border-t border-[#F2F1EB] pt-2 text-[11px] text-[#57534E]">
                      {scanResult.extraction.diskon > 0 && (
                        <div className="flex justify-between">
                          <span>Diskon</span>
                          <span className="text-[#15803D]">
                            -{formatRupiah(scanResult.extraction.diskon)}
                          </span>
                        </div>
                      )}
                      {scanResult.extraction.pajak > 0 && (
                        <div className="flex justify-between">
                          <span>Pajak / PPN</span>
                          <span>+{formatRupiah(scanResult.extraction.pajak)}</span>
                        </div>
                      )}
                      {scanResult.extraction.biaya_layanan > 0 && (
                        <div className="flex justify-between">
                          <span>Biaya Layanan</span>
                          <span>
                            +{formatRupiah(scanResult.extraction.biaya_layanan)}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Footer on Review Step */}
        {step === "review" && (
          <div className="border-t border-[#E7E5DF] bg-white px-4 pt-3 pb-4">
            <button
              type="button"
              onClick={handleSave}
              disabled={isPending}
              className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-[#15803D] px-5 text-base font-bold text-white shadow-sm hover:bg-[#166534] disabled:opacity-60"
            >
              {isPending ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <>
                  <Check className="h-5 w-5" />
                  <span>
                    {splitEnabled && splitRows.length >= 2
                      ? `Simpan ${splitRows.length} Transaksi`
                      : "Simpan Transaksi"}
                  </span>
                </>
              )}
            </button>
            <p className="mt-1.5 text-center text-[11px] text-[#57534E]">
              AI tidak pernah menyimpan otomatis tanpa konfirmasi Anda.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
