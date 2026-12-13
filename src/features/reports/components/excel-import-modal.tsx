"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  X,
  Upload,
  FileSpreadsheet,
  Download,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { formatRupiah, formatTanggalID } from "@/lib/utils/format";

interface ParsedImportRow {
  tanggal: string;
  jenis: "masuk" | "keluar";
  categoryId: string;
  categoryName: string;
  nominal: number;
  catatan: string | null;
}

interface ExcelImportModalProps {
  open: boolean;
  onClose: () => void;
  familyId: string;
}

export function ExcelImportModal({
  open,
  onClose,
  familyId,
}: ExcelImportModalProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [step, setStep] = useState<"upload" | "preview" | "done">("upload");
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<ParsedImportRow[]>([]);
  const [skippedCount, setSkippedCount] = useState(0);
  const [importedCount, setImportedCount] = useState(0);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/import/excel", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as {
        parsedRows?: ParsedImportRow[];
        skippedCount?: number;
        error?: string;
      };
      if (!res.ok || !json.parsedRows) {
        throw new Error(json.error ?? "Gagal membaca file Excel.");
      }

      setRows(json.parsedRows);
      setSkippedCount(json.skippedCount ?? 0);
      setStep("preview");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memproses file Excel."
      );
    } finally {
      setLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleCommit() {
    if (rows.length === 0) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/import/excel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "commit",
          familyId,
          rows: rows.map((r) => ({
            tanggal: r.tanggal,
            jenis: r.jenis,
            categoryId: r.categoryId,
            nominal: r.nominal,
            catatan: r.catatan,
          })),
        }),
      });
      const json = (await res.json()) as {
        importedCount?: number;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error ?? "Gagal menyimpan data impor.");
      }

      setImportedCount(json.importedCount ?? rows.length);
      setStep("done");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengimpor data.");
    } finally {
      setLoading(false);
    }
  }

  function handleClose() {
    setStep("upload");
    setRows([]);
    setSkippedCount(0);
    setError(null);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Impor Data Excel Lama"
    >
      <div className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-[#FAFAF7] shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-[#E7E5DF] bg-white px-4 py-3">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-[#15803D]" />
            <h2 className="text-base font-extrabold text-[#1C1917]">
              Impor Data Excel Lama
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Tutup"
            className="flex h-9 w-9 items-center justify-center rounded-full text-[#57534E] hover:bg-[#F2F1EB]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {error && (
            <div className="flex items-start gap-2 rounded-2xl border border-[#FECACA] bg-[#FEE2E2] p-3 text-xs text-[#991B1B]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {step === "upload" && (
            <div className="space-y-4">
              <div className="rounded-3xl border border-[#E7E5DF] bg-white p-5 text-center">
                <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#15803D]">
                  <Upload className="h-7 w-7" />
                </div>
                <h3 className="text-sm font-extrabold text-[#1C1917]">
                  Pindahkan Catatan Excel ke Kanthong
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
                  Unggah file <strong>.xlsx</strong> atau <strong>.csv</strong>{" "}
                  dengan kolom <em>Tanggal, Jenis, Kategori, Nominal, Catatan</em>.
                  Maksimal 500 transaksi per impor.
                </p>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.csv"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <div className="mt-4 space-y-2.5">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#15803D] px-4 text-sm font-bold text-white shadow-xs hover:bg-[#166534] disabled:opacity-60"
                  >
                    {loading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                    <span>Pilih File Excel / CSV</span>
                  </button>

                  <a
                    href="/api/import/excel"
                    download="Kanthong-Template-Impor.xlsx"
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-[#E7E5DF] bg-[#FAFAF7] px-4 text-xs font-bold text-[#1C1917] hover:bg-[#F2F1EB]"
                  >
                    <Download className="h-4 w-4 text-[#15803D]" />
                    <span>Unduh Template Excel</span>
                  </a>
                </div>
              </div>
            </div>
          )}

          {step === "preview" && (
            <div className="space-y-3">
              <div className="rounded-2xl border border-[#BBF7D0] bg-[#DCFCE7]/60 p-3.5 text-xs text-[#166534]">
                <p className="font-bold">
                  {rows.length} transaksi valid siap diimpor.
                </p>
                {skippedCount > 0 && (
                  <p className="mt-0.5 text-[#92400E]">
                    {skippedCount} baris dilewati karena tanggal atau nominal
                    tidak terbaca.
                  </p>
                )}
              </div>

              <div className="overflow-hidden rounded-2xl border border-[#E7E5DF] bg-white">
                <div className="bg-[#FAFAF7] px-3.5 py-2 text-[11px] font-bold text-[#57534E]">
                  Pratinjau (maksimal 10 baris pertama)
                </div>
                <div className="divide-y divide-[#F2F1EB] px-3.5">
                  {rows.slice(0, 10).map((r, i) => (
                    <div
                      key={`${r.tanggal}-${i}`}
                      className="flex items-center justify-between gap-2 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-[#1C1917]">
                          {r.categoryName}
                        </p>
                        <p className="truncate text-[11px] text-[#57534E]">
                          {formatTanggalID(r.tanggal)}
                          {r.catatan ? ` · ${r.catatan}` : ""}
                        </p>
                      </div>
                      <span
                        className={`tabular-rupiah shrink-0 font-extrabold ${
                          r.jenis === "masuk"
                            ? "text-[#15803D]"
                            : "text-[#DC2626]"
                        }`}
                      >
                        {formatRupiah(r.nominal, {
                          showSign: true,
                          jenis: r.jenis,
                        })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep("upload")}
                  disabled={loading}
                  className="min-h-12 rounded-2xl border border-[#E7E5DF] bg-white text-xs font-bold text-[#1C1917]"
                >
                  Pilih File Lain
                </button>
                <button
                  type="button"
                  onClick={handleCommit}
                  disabled={loading || rows.length === 0}
                  className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[#15803D] text-xs font-bold text-white hover:bg-[#166534] disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <span>Impor {rows.length} Transaksi</span>
                  )}
                </button>
              </div>
            </div>
          )}

          {step === "done" && (
            <div className="rounded-3xl border border-[#BBF7D0] bg-white p-6 text-center">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#15803D]">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h3 className="text-base font-extrabold text-[#1C1917]">
                Impor Berhasil!
              </h3>
              <p className="mt-1 text-xs text-[#57534E]">
                Sebanyak <strong>{importedCount} transaksi</strong> telah
                dimasukkan ke buku kas keluarga Anda.
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="mt-4 min-h-11 w-full rounded-2xl bg-[#15803D] text-sm font-bold text-white"
              >
                Selesai
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
