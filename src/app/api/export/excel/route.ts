import { NextResponse, type NextRequest } from "next/server";
import ExcelJS from "exceljs";
import { metric } from "@vercel/functions";
import { getActiveFamilyContext } from "@/features/family/queries";
import { getMonthlyReportData } from "@/features/reports/queries";
import { formatBulanID, getCurrentMonthWIB } from "@/lib/utils/format";

const RUPIAH_FMT = '"Rp"#,##0;-"Rp"#,##0;"Rp"0';

function styleHeaderRow(row: ExcelJS.Row) {
  row.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  row.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF104C2E" },
  };
  row.alignment = { vertical: "middle", horizontal: "left" };
  row.height = 24;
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

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Kanthong";
  workbook.created = new Date();

  const monthLabel = formatBulanID(report.month);
  const prevMonthLabel = formatBulanID(report.prevMonth);

  // SHEET 1: RINGKASAN
  const summarySheet = workbook.addWorksheet("Ringkasan");
  summarySheet.columns = [
    { width: 28 },
    { width: 20 },
    { width: 20 },
    { width: 16 },
  ];

  summarySheet.addRow([`LAPORAN KEUANGAN KELUARGA — ${report.familyName}`]);
  summarySheet.getRow(1).font = { bold: true, size: 14, color: { argb: "FF104C2E" } };
  summarySheet.addRow([`Periode: ${monthLabel}`]);
  summarySheet.getRow(2).font = { italic: true, size: 11, color: { argb: "FF57534E" } };
  summarySheet.addRow([]);

  const overviewHeader = summarySheet.addRow([
    "Ringkasan Utama",
    monthLabel,
    prevMonthLabel,
    "Perubahan",
  ]);
  styleHeaderRow(overviewHeader);

  const masukRow = summarySheet.addRow([
    "Total Pemasukan",
    report.totalMasuk,
    report.prevMasuk,
    report.masukDeltaPct !== null ? `${report.masukDeltaPct > 0 ? "+" : ""}${report.masukDeltaPct}%` : "-",
  ]);
  masukRow.getCell(2).numFmt = RUPIAH_FMT;
  masukRow.getCell(3).numFmt = RUPIAH_FMT;

  const keluarRow = summarySheet.addRow([
    "Total Pengeluaran",
    report.totalKeluar,
    report.prevKeluar,
    report.keluarDeltaPct !== null ? `${report.keluarDeltaPct > 0 ? "+" : ""}${report.keluarDeltaPct}%` : "-",
  ]);
  keluarRow.getCell(2).numFmt = RUPIAH_FMT;
  keluarRow.getCell(3).numFmt = RUPIAH_FMT;

  const saldoRow = summarySheet.addRow([
    "Sisa Saldo",
    report.saldo,
    report.prevSaldo,
    "",
  ]);
  saldoRow.font = { bold: true };
  saldoRow.getCell(2).numFmt = RUPIAH_FMT;
  saldoRow.getCell(3).numFmt = RUPIAH_FMT;

  summarySheet.addRow([]);
  const catHeader = summarySheet.addRow([
    "Pengeluaran per Kategori",
    "Total",
    "Jumlah Transaksi",
    "Porsi",
  ]);
  styleHeaderRow(catHeader);

  for (const cat of report.expenseByCategory) {
    const r = summarySheet.addRow([
      cat.nama,
      cat.total,
      cat.count,
      `${cat.percent}%`,
    ]);
    r.getCell(2).numFmt = RUPIAH_FMT;
  }

  summarySheet.addRow([]);
  const memHeader = summarySheet.addRow([
    "Ringkasan per Anggota",
    "Pemasukan",
    "Pengeluaran",
    "Transaksi",
  ]);
  styleHeaderRow(memHeader);

  for (const m of report.byMember) {
    const r = summarySheet.addRow([m.nama, m.masuk, m.keluar, m.txCount]);
    r.getCell(2).numFmt = RUPIAH_FMT;
    r.getCell(3).numFmt = RUPIAH_FMT;
  }

  // SHEET 2: ANGGARAN
  const budgetSheet = workbook.addWorksheet("Anggaran");
  budgetSheet.columns = [
    { width: 26 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
    { width: 14 },
    { width: 18 },
  ];
  const bHeader = budgetSheet.addRow([
    "Kategori",
    "Batas Anggaran",
    "Terpakai",
    "Sisa",
    "Pemakaian",
    "Status",
  ]);
  styleHeaderRow(bHeader);

  for (const cat of report.expenseByCategory.filter((c) => c.budgetLimit !== null)) {
    const limit = cat.budgetLimit ?? 0;
    const pct = cat.budgetPercent ?? 0;
    const status =
      pct >= 100 ? "Melebihi Batas" : pct >= 80 ? "Mendekati Batas" : "Aman";
    const r = budgetSheet.addRow([
      cat.nama,
      limit,
      cat.total,
      limit - cat.total,
      `${pct}%`,
      status,
    ]);
    r.getCell(2).numFmt = RUPIAH_FMT;
    r.getCell(3).numFmt = RUPIAH_FMT;
    r.getCell(4).numFmt = RUPIAH_FMT;
  }

  // SHEET 3: TRANSAKSI
  const txSheet = workbook.addWorksheet("Transaksi");
  txSheet.columns = [
    { width: 14 },
    { width: 14 },
    { width: 22 },
    { width: 18 },
    { width: 18 },
    { width: 34 },
    { width: 12 },
  ];
  const tHeader = txSheet.addRow([
    "Tanggal",
    "Jenis",
    "Kategori",
    "Anggota",
    "Nominal",
    "Catatan",
    "Sumber",
  ]);
  styleHeaderRow(tHeader);

  for (const tx of report.transactions) {
    const r = txSheet.addRow([
      tx.tanggal,
      tx.jenis === "masuk" ? "Pemasukan" : "Pengeluaran",
      tx.categoryName,
      tx.memberName,
      tx.nominal,
      tx.rincianTersembunyi ? "(Transaksi Pribadi)" : tx.catatan ?? "",
      tx.sumberInput,
    ]);
    r.getCell(5).numFmt = RUPIAH_FMT;
  }

  const buffer = await workbook.xlsx.writeBuffer();
  metric("kanthong.report.exported", 1, { format: "excel" });

  return new NextResponse(new Uint8Array(buffer as ArrayBuffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="Kanthong-Laporan-${report.month}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
