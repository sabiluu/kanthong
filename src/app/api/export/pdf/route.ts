import fs from "node:fs";
import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { metric } from "@vercel/functions";
import { getActiveFamilyContext } from "@/features/family/queries";
import { getMonthlyReportData } from "@/features/reports/queries";
import {
  formatBulanID,
  formatRupiah,
  getCurrentMonthWIB,
} from "@/lib/utils/format";

// StandardFonts (Helvetica) hanya mendukung karakter WinAnsi — bersihkan emoji/simbol non-Latin
function safePdfText(input: string, maxLen = 64): string {
  const cleaned = input
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 3)}...`;
}

export async function GET(request: NextRequest) {
  const ctx = await getActiveFamilyContext();
  if (!ctx || !ctx.family) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  const rawBulan = request.nextUrl.searchParams.get("bulan");
  const bulan =
    rawBulan && /^\d{4}-\d{2}$/.test(rawBulan) ? rawBulan : getCurrentMonthWIB();

  const report = await getMonthlyReportData(ctx.family.id, bulan);
  if (!report) {
    return NextResponse.json(
      { error: "Data laporan tidak ditemukan." },
      { status: 404 }
    );
  }

  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const PAGE_W = 595.28; // A4 width
  const PAGE_H = 841.89; // A4 height
  const MARGIN = 44;

  const brandGreen = rgb(0.063, 0.298, 0.18); // #104C2E
  const softBg = rgb(0.98, 0.98, 0.969); // #FAFAF7
  const ink = rgb(0.11, 0.098, 0.09); // #1C1917
  const muted = rgb(0.34, 0.325, 0.306); // #57534E
  const emerald = rgb(0.082, 0.502, 0.239); // #15803D
  const coral = rgb(0.863, 0.149, 0.149); // #DC2626
  const lineCol = rgb(0.906, 0.898, 0.875); // #E7E5DF

  let page = pdfDoc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H;

  function ensureSpace(requiredHeight: number) {
    if (y - requiredHeight < 56) {
      page = pdfDoc.addPage([PAGE_W, PAGE_H]);
      y = PAGE_H - 48;
    }
  }

  // Header Banner
  page.drawRectangle({
    x: 0,
    y: PAGE_H - 96,
    width: PAGE_W,
    height: 96,
    color: brandGreen,
  });

  // Embed logo Kanthong jika tersedia
  try {
    const iconPath = path.join(process.cwd(), "public/brand/kanthong-icon.png");
    const iconBytes = fs.readFileSync(iconPath);
    const pngImg = await pdfDoc.embedPng(iconBytes);
    page.drawImage(pngImg, {
      x: MARGIN,
      y: PAGE_H - 72,
      width: 44,
      height: 44,
    });
  } catch {
    // Abaikan jika file ikon tidak terbaca
  }

  page.drawText("LAPORAN KEUANGAN KELUARGA", {
    x: MARGIN + 56,
    y: PAGE_H - 44,
    size: 16,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  page.drawText(
    safePdfText(
      `${report.familyName}  |  Periode ${formatBulanID(report.month)}`,
      80
    ),
    {
      x: MARGIN + 56,
      y: PAGE_H - 64,
      size: 10.5,
      font: fontRegular,
      color: rgb(0.86, 0.96, 0.9),
    }
  );

  y = PAGE_H - 122;

  // 3 Summary Cards
  const cardW = (PAGE_W - MARGIN * 2 - 20) / 3;
  const cards = [
    {
      label: "Total Pemasukan",
      val: formatRupiah(report.totalMasuk),
      color: emerald,
    },
    {
      label: "Total Pengeluaran",
      val: formatRupiah(report.totalKeluar),
      color: coral,
    },
    {
      label: "Sisa Saldo",
      val: formatRupiah(report.saldo),
      color: report.saldo < 0 ? coral : ink,
    },
  ];

  cards.forEach((card, i) => {
    const x = MARGIN + i * (cardW + 10);
    page.drawRectangle({
      x,
      y: y - 56,
      width: cardW,
      height: 56,
      color: softBg,
      borderColor: lineCol,
      borderWidth: 1,
    });
    page.drawText(card.label, {
      x: x + 12,
      y: y - 20,
      size: 9,
      font: fontRegular,
      color: muted,
    });
    page.drawText(safePdfText(card.val, 24), {
      x: x + 12,
      y: y - 41,
      size: 13,
      font: fontBold,
      color: card.color,
    });
  });

  y -= 76;

  // Perbandingan bulan lalu
  const compareText =
    report.keluarDeltaPct !== null
      ? `Perbandingan vs ${formatBulanID(report.prevMonth)}: pengeluaran ${
          report.keluarDelta > 0
            ? `naik ${report.keluarDeltaPct}% (+${formatRupiah(report.keluarDelta)})`
            : report.keluarDelta < 0
              ? `turun ${Math.abs(report.keluarDeltaPct)}% (${formatRupiah(Math.abs(report.keluarDelta))} lebih hemat)`
              : "sama persis"
        }  |  Total ${report.txCount} transaksi`
      : `Total ${report.txCount} transaksi tercatat di ${formatBulanID(report.month)}.`;

  page.drawText(safePdfText(compareText, 110), {
    x: MARGIN,
    y,
    size: 9.5,
    font: fontRegular,
    color: muted,
  });

  y -= 26;

  // Section 1: Pengeluaran per Kategori
  page.drawText("1. Pengeluaran per Kategori", {
    x: MARGIN,
    y,
    size: 12,
    font: fontBold,
    color: brandGreen,
  });
  y -= 18;

  const colCat = [MARGIN, MARGIN + 195, MARGIN + 265, MARGIN + 375, MARGIN + 435];
  page.drawRectangle({
    x: MARGIN,
    y: y - 4,
    width: PAGE_W - MARGIN * 2,
    height: 18,
    color: softBg,
  });
  ["Kategori", "Transaksi", "Total", "Porsi", "Anggaran"].forEach((h, i) => {
    page.drawText(h, { x: colCat[i] + 4, y: y + 1, size: 9, font: fontBold, color: ink });
  });
  y -= 20;

  if (report.expenseByCategory.length === 0) {
    page.drawText("Belum ada pengeluaran pada bulan ini.", {
      x: MARGIN + 4,
      y,
      size: 9,
      font: fontRegular,
      color: muted,
    });
    y -= 18;
  } else {
    for (const cat of report.expenseByCategory) {
      ensureSpace(20);
      page.drawText(safePdfText(cat.nama, 30), { x: colCat[0] + 4, y, size: 9, font: fontRegular, color: ink });
      page.drawText(`${cat.count}x`, { x: colCat[1] + 4, y, size: 9, font: fontRegular, color: muted });
      page.drawText(formatRupiah(cat.total), { x: colCat[2] + 4, y, size: 9, font: fontBold, color: ink });
      page.drawText(`${cat.percent}%`, { x: colCat[3] + 4, y, size: 9, font: fontRegular, color: muted });
      page.drawText(
        cat.budgetLimit ? `${cat.budgetPercent ?? 0}%` : "-",
        { x: colCat[4] + 4, y, size: 9, font: fontRegular, color: muted }
      );
      page.drawLine({
        start: { x: MARGIN, y: y - 5 },
        end: { x: PAGE_W - MARGIN, y: y - 5 },
        thickness: 0.5,
        color: lineCol,
      });
      y -= 18;
    }
  }

  y -= 14;
  ensureSpace(64);

  // Section 2: Rincian per Anggota
  page.drawText("2. Ringkasan per Anggota Keluarga", {
    x: MARGIN,
    y,
    size: 12,
    font: fontBold,
    color: brandGreen,
  });
  y -= 18;

  const colMem = [MARGIN, MARGIN + 180, MARGIN + 305, MARGIN + 430];
  page.drawRectangle({
    x: MARGIN,
    y: y - 4,
    width: PAGE_W - MARGIN * 2,
    height: 18,
    color: softBg,
  });
  ["Anggota", "Pemasukan", "Pengeluaran", "Transaksi"].forEach((h, i) => {
    page.drawText(h, { x: colMem[i] + 4, y: y + 1, size: 9, font: fontBold, color: ink });
  });
  y -= 20;

  for (const m of report.byMember) {
    ensureSpace(20);
    page.drawText(safePdfText(m.nama, 28), { x: colMem[0] + 4, y, size: 9, font: fontBold, color: ink });
    page.drawText(formatRupiah(m.masuk), { x: colMem[1] + 4, y, size: 9, font: fontRegular, color: emerald });
    page.drawText(formatRupiah(m.keluar), { x: colMem[2] + 4, y, size: 9, font: fontRegular, color: coral });
    page.drawText(`${m.txCount}x`, { x: colMem[3] + 4, y, size: 9, font: fontRegular, color: muted });
    page.drawLine({
      start: { x: MARGIN, y: y - 5 },
      end: { x: PAGE_W - MARGIN, y: y - 5 },
      thickness: 0.5,
      color: lineCol,
    });
    y -= 18;
  }

  y -= 14;
  ensureSpace(64);

  // Section 3: Daftar Transaksi
  page.drawText(`3. Daftar Transaksi (${report.transactions.length})`, {
    x: MARGIN,
    y,
    size: 12,
    font: fontBold,
    color: brandGreen,
  });
  y -= 18;

  const colTx = [MARGIN, MARGIN + 68, MARGIN + 166, MARGIN + 246, MARGIN + 332];
  page.drawRectangle({
    x: MARGIN,
    y: y - 4,
    width: PAGE_W - MARGIN * 2,
    height: 18,
    color: softBg,
  });
  ["Tanggal", "Kategori", "Anggota", "Nominal", "Catatan"].forEach((h, i) => {
    page.drawText(h, { x: colTx[i] + 3, y: y + 1, size: 8.5, font: fontBold, color: ink });
  });
  y -= 19;

  for (const tx of report.transactions.slice(0, 150)) {
    ensureSpace(18);
    page.drawText(tx.tanggal, { x: colTx[0] + 3, y, size: 8, font: fontRegular, color: muted });
    page.drawText(safePdfText(tx.categoryName, 17), { x: colTx[1] + 3, y, size: 8, font: fontBold, color: ink });
    page.drawText(safePdfText(tx.memberName, 14), { x: colTx[2] + 3, y, size: 8, font: fontRegular, color: muted });
    page.drawText(
      formatRupiah(tx.nominal, { showSign: true, jenis: tx.jenis }),
      {
        x: colTx[3] + 3,
        y,
        size: 8,
        font: fontBold,
        color: tx.jenis === "masuk" ? emerald : coral,
      }
    );
    const noteText = tx.rincianTersembunyi
      ? "(Pribadi)"
      : safePdfText(tx.catatan || "-", 32);
    page.drawText(noteText, { x: colTx[4] + 3, y, size: 8, font: fontRegular, color: muted });
    page.drawLine({
      start: { x: MARGIN, y: y - 4 },
      end: { x: PAGE_W - MARGIN, y: y - 4 },
      thickness: 0.4,
      color: lineCol,
    });
    y -= 16;
  }

  // Footer di setiap halaman
  const pages = pdfDoc.getPages();
  pages.forEach((p, idx) => {
    p.drawText(
      `Kanthong — Laporan ${formatBulanID(report.month)}  |  Halaman ${idx + 1} dari ${pages.length}`,
      {
        x: MARGIN,
        y: 26,
        size: 8,
        font: fontRegular,
        color: muted,
      }
    );
  });

  const pdfBytes = await pdfDoc.save();
  metric("kanthong.report.exported", 1, { format: "pdf" });

  return new NextResponse(new Uint8Array(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Kanthong-Laporan-${report.month}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
