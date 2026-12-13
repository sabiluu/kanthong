"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  Share2,
  Upload,
  TrendingDown,
  TrendingUp,
  ArrowDownLeft,
  ArrowUpRight,
  Loader2,
  Eye,
  Download,
} from "lucide-react";
import { CategoryIcon } from "@/lib/utils/category-icons";
import { formatBulanID, formatRupiah } from "@/lib/utils/format";
import { ExcelImportModal } from "@/features/reports/components/excel-import-modal";
import type { MonthlyReportData } from "@/features/reports/queries";

interface ReportsViewProps {
  report: MonthlyReportData;
}

function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split("-").map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
}

export function ReportsView({ report }: ReportsViewProps) {
  const router = useRouter();
  const [importOpen, setImportOpen] = useState(false);
  const [showCardPreview, setShowCardPreview] = useState(false);
  const [sharingWa, setSharingWa] = useState(false);

  const monthLabel = formatBulanID(report.month);
  const prevLabel = formatBulanID(report.prevMonth);
  const waCardUrl = `/api/export/wa-card?bulan=${report.month}`;

  async function handleShareWhatsAppCard() {
    setSharingWa(true);
    const caption =
      `Ringkasan Keuangan *${report.familyName}* (${monthLabel}):\n` +
      `• Pemasukan: ${formatRupiah(report.totalMasuk)}\n` +
      `• Pengeluaran: ${formatRupiah(report.totalKeluar)}\n` +
      `• Sisa Saldo: ${formatRupiah(report.saldo)}\n\n` +
      `Dicatat bersama di Kanthong.`;

    try {
      const res = await fetch(waCardUrl);
      const blob = await res.blob();
      const file = new File([blob], `Kanthong-Ringkasan-${report.month}.png`, {
        type: "image/png",
      });

      // Gunakan Web Share API (Android/iOS) agar langsung berbagi gambar PNG ke WhatsApp
      if (
        typeof navigator !== "undefined" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          title: `Laporan ${report.familyName} — ${monthLabel}`,
          text: caption,
          files: [file],
        });
        return;
      }

      // Fallback desktop: unduh gambar PNG & buka WhatsApp dengan teks ringkasan
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Kanthong-Ringkasan-${report.month}.png`;
      a.click();
      URL.revokeObjectURL(url);

      window.open(
        `https://wa.me/?text=${encodeURIComponent(caption)}`,
        "_blank",
        "noopener,noreferrer"
      );
    } catch {
      // Pengguna membatalkan dialog share
    } finally {
      setSharingWa(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Header + Month Picker */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-extrabold text-[#1C1917]">
            Laporan Bulanan
          </h1>
          <p className="text-xs text-[#57534E]">
            Ringkasan otomatis, perbandingan bulan lalu, ekspor Excel/PDF, &amp;
            kartu WA.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-2xl border border-[#E7E5DF] bg-white px-2 py-1 text-xs font-bold text-[#1C1917]">
          <button
            type="button"
            aria-label="Bulan sebelumnya"
            onClick={() =>
              router.push(`/laporan?bulan=${shiftMonth(report.month, -1)}`)
            }
            className="flex h-8 w-8 items-center justify-center rounded-xl hover:bg-[#F2F1EB]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-28 text-center">{monthLabel}</span>
          <button
            type="button"
            aria-label="Bulan berikutnya"
            onClick={() =>
              router.push(`/laporan?bulan=${shiftMonth(report.month, 1)}`)
            }
            className="flex h-8 w-8 items-center justify-center rounded-xl hover:bg-[#F2F1EB]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Ringkasan & Perbandingan dengan Bulan Lalu */}
      <section className="rounded-3xl border border-[#E7E5DF] bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#57534E]">
              Sisa Saldo · {monthLabel}
            </p>
            <p
              className={`tabular-rupiah mt-1 text-3xl font-extrabold ${
                report.saldo < 0 ? "text-[#DC2626]" : "text-[#1C1917]"
              }`}
            >
              {formatRupiah(report.saldo)}
            </p>
          </div>

          {report.keluarDeltaPct !== null && (
            <div
              className={`inline-flex items-center gap-1.5 rounded-2xl px-3 py-2 text-xs font-bold ${
                report.keluarDelta <= 0
                  ? "bg-[#DCFCE7] text-[#15803D]"
                  : "bg-[#FEF3C7] text-[#92400E]"
              }`}
            >
              {report.keluarDelta <= 0 ? (
                <TrendingDown className="h-4 w-4" />
              ) : (
                <TrendingUp className="h-4 w-4" />
              )}
              <span>
                {report.keluarDelta <= 0
                  ? `${Math.abs(report.keluarDeltaPct)}% lebih hemat vs ${prevLabel}`
                  : `Naik ${report.keluarDeltaPct}% vs ${prevLabel}`}
              </span>
            </div>
          )}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-[#DCFCE7]/60 p-3.5">
            <div className="flex items-center gap-1 text-xs font-semibold text-[#166534]">
              <ArrowDownLeft className="h-4 w-4" />
              <span>Pemasukan</span>
            </div>
            <p className="tabular-rupiah mt-1 text-base font-extrabold text-[#15803D]">
              {formatRupiah(report.totalMasuk)}
            </p>
            <p className="tabular-rupiah mt-0.5 text-[11px] text-[#166534]/80">
              {prevLabel}: {formatRupiah(report.prevMasuk)}
            </p>
          </div>

          <div className="rounded-2xl bg-[#FEE2E2]/60 p-3.5">
            <div className="flex items-center gap-1 text-xs font-semibold text-[#991B1B]">
              <ArrowUpRight className="h-4 w-4" />
              <span>Pengeluaran</span>
            </div>
            <p className="tabular-rupiah mt-1 text-base font-extrabold text-[#DC2626]">
              {formatRupiah(report.totalKeluar)}
            </p>
            <p className="tabular-rupiah mt-0.5 text-[11px] text-[#991B1B]/80">
              {prevLabel}: {formatRupiah(report.prevKeluar)}
            </p>
          </div>
        </div>
      </section>

      {/* Ekspor, Bagikan ke WA & Impor Excel */}
      <section className="rounded-3xl border border-[#E7E5DF] bg-white p-5 shadow-xs">
        <h2 className="text-base font-bold text-[#1C1917]">
          Ekspor, Bagikan &amp; Impor Data
        </h2>

        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleShareWhatsAppCard}
            disabled={sharingWa}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[#15803D] px-4 text-xs font-bold text-white shadow-2xs hover:bg-[#166534] disabled:opacity-60"
          >
            {sharingWa ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Share2 className="h-4 w-4" />
            )}
            <span>Bagikan Gambar ke WhatsApp</span>
          </button>

          <a
            href={`/api/export/excel?bulan=${report.month}`}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-[#E7E5DF] bg-[#FAFAF7] px-4 text-xs font-bold text-[#1C1917] hover:bg-[#F2F1EB]"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#15803D]" />
            <span>Ekspor Excel (.xlsx)</span>
          </a>

          <a
            href={`/api/export/pdf?bulan=${report.month}`}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-[#E7E5DF] bg-[#FAFAF7] px-4 text-xs font-bold text-[#1C1917] hover:bg-[#F2F1EB]"
          >
            <FileText className="h-4 w-4 text-[#DC2626]" />
            <span>Unduh Laporan PDF</span>
          </a>

          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-[#15803D]/30 bg-[#DCFCE7]/40 px-4 text-xs font-bold text-[#15803D] hover:bg-[#DCFCE7]/70"
          >
            <Upload className="h-4 w-4" />
            <span>Impor Excel Lama</span>
          </button>
        </div>

        {/* Pratinjau Kartu Gambar WhatsApp */}
        <div className="mt-3 border-t border-[#F2F1EB] pt-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setShowCardPreview((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#15803D] hover:underline"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>
                {showCardPreview
                  ? "Sembunyikan pratinjau kartu WA"
                  : "Lihat pratinjau kartu gambar WhatsApp"}
              </span>
            </button>

            <a
              href={waCardUrl}
              download={`Kanthong-Ringkasan-${report.month}.png`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#57534E] hover:text-[#1C1917]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Unduh PNG</span>
            </a>
          </div>

          {showCardPreview && (
            <div className="mt-3 overflow-hidden rounded-2xl border border-[#E7E5DF] bg-[#FAFAF7]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={waCardUrl}
                alt={`Kartu ringkasan ${report.familyName} ${monthLabel}`}
                className="mx-auto max-h-[480px] w-auto object-contain"
              />
            </div>
          )}
        </div>
      </section>

      {/* Rincian Pengeluaran per Kategori */}
      <section className="rounded-3xl border border-[#E7E5DF] bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-[#1C1917]">
            Rincian Pengeluaran per Kategori
          </h2>
          <Link
            href={`/anggaran?bulan=${report.month}`}
            className="text-xs font-bold text-[#15803D] hover:underline"
          >
            Lihat anggaran →
          </Link>
        </div>

        {report.expenseByCategory.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#57534E]">
            Belum ada pengeluaran di {monthLabel}.
          </p>
        ) : (
          <div className="divide-y divide-[#F2F1EB]">
            {report.expenseByCategory.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
                    style={{ backgroundColor: cat.warna }}
                  >
                    <CategoryIcon name={cat.ikon} className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#1C1917]">
                      {cat.nama}
                    </p>
                    <p className="text-[11px] text-[#57534E]">
                      {cat.count} transaksi · {cat.percent}% dari pengeluaran
                      {cat.budgetLimit
                        ? ` · Anggaran ${cat.budgetPercent}%`
                        : ""}
                    </p>
                  </div>
                </div>
                <span className="tabular-rupiah shrink-0 text-sm font-extrabold text-[#1C1917]">
                  {formatRupiah(cat.total)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Rincian per Anggota */}
      <section className="rounded-3xl border border-[#E7E5DF] bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-[#1C1917]">
            Rincian per Anggota Keluarga
          </h2>
          <Link
            href="/transaksi"
            className="text-xs font-bold text-[#15803D] hover:underline"
          >
            Semua transaksi →
          </Link>
        </div>

        <div className="divide-y divide-[#F2F1EB]">
          {report.byMember.map((m) => (
            <div
              key={m.userId}
              className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
            >
              <div>
                <p className="text-sm font-bold text-[#1C1917]">{m.nama}</p>
                <p className="text-[11px] text-[#57534E]">
                  {m.txCount} transaksi · {m.expensePercent}% pengeluaran
                  keluarga
                </p>
              </div>
              <div className="text-right">
                <p className="tabular-rupiah font-bold text-[#DC2626]">
                  -{formatRupiah(m.keluar)}
                </p>
                {m.masuk > 0 && (
                  <p className="tabular-rupiah text-[11px] font-semibold text-[#15803D]">
                    +{formatRupiah(m.masuk)}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <ExcelImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        familyId={report.familyId}
      />
    </div>
  );
}
