import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import ExcelJS from "exceljs";
import { z } from "zod";
import { metric } from "@vercel/functions";
import { createClient } from "@/lib/supabase/server";
import { getActiveFamilyContext } from "@/features/family/queries";
import { getTodayWIB } from "@/lib/utils/format";
import type { Category } from "@/types/database";

const MAX_IMPORT_ROWS = 500;
const MAX_FILE_BYTES = 5 * 1024 * 1024;

function cellToString(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return "";
  if (val instanceof Date) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, "0");
    const d = String(val.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  if (typeof val === "object") {
    if ("result" in val && val.result !== undefined) {
      return cellToString(val.result as ExcelJS.CellValue);
    }
    if ("text" in val && typeof val.text === "string") {
      return val.text;
    }
    if ("richText" in val && Array.isArray(val.richText)) {
      return val.richText.map((r) => r.text).join("");
    }
    return "";
  }
  return String(val).trim();
}

function parseFlexibleDate(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;

  // YYYY-MM-DD
  if (/^\d{4}-\d{1,2}-\d{1,2}/.test(s)) {
    const [y, m, d] = s.slice(0, 10).split("-").map(Number);
    if (y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const d = Number(dmy[1]);
    const m = Number(dmy[2]);
    const y = Number(dmy[3]);
    if (y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    }
  }

  // Fallback JS Date parse
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    if (y >= 2000 && y <= 2100) {
      return `${y}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(
        parsed.getDate()
      ).padStart(2, "0")}`;
    }
  }

  return null;
}

function parseFlexibleNominal(raw: string): number {
  const cleaned = raw.trim();
  if (!cleaned) return 0;

  // Hilangkan prefix Rp, spasi, dan desimal ,00 / .00 di akhir
  const withoutCurrency = cleaned
    .replace(/^rp\.?\s*/i, "")
    .replace(/[.,]00$/, "")
    .trim();

  // Ambil digit saja (tangani tanda minus untuk deteksi keluar jika perlu)
  const digits = withoutCurrency.replace(/[^\d]/g, "");
  if (!digits) return 0;
  const num = Number.parseInt(digits, 10);
  if (!Number.isFinite(num) || num <= 0 || num > 999_999_999_999) return 0;
  return num;
}

function parseJenis(rawJenis: string, rawNominal: string): "masuk" | "keluar" {
  const j = rawJenis.trim().toLowerCase();
  if (/masuk|income|kredit|credit|gaji|pemasukan|\+/.test(j)) return "masuk";
  if (/keluar|expense|debit|pengeluaran|belanja|-/.test(j)) return "keluar";
  if (rawNominal.trim().startsWith("+")) return "masuk";
  return "keluar";
}

function matchCategory(
  rawCat: string,
  jenis: "masuk" | "keluar",
  categories: Category[]
): Category | undefined {
  const scoped = categories.filter((c) => c.jenis === jenis);
  const q = rawCat.trim().toLowerCase();
  if (q) {
    const exact = scoped.find((c) => c.nama.toLowerCase() === q);
    if (exact) return exact;
    const partial = scoped.find(
      (c) => c.nama.toLowerCase().includes(q) || q.includes(c.nama.toLowerCase())
    );
    if (partial) return partial;
  }
  return (
    scoped.find((c) => c.nama.toLowerCase() === "lain-lain") ?? scoped[0]
  );
}

function parseCsvLines(text: string): string[][] {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);

  if (lines.length === 0) return [];

  // Deteksi pemisah koma atau titik-koma (umum pada Excel Indonesia)
  const firstLine = lines[0];
  const sep =
    (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0)
      ? ";"
      : ",";

  return lines.map((line) => {
    const cols: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === sep && !inQuotes) {
        cols.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    cols.push(current.trim());
    return cols;
  });
}

// GET /api/import/excel -> Unduh template Excel siap pakai
export async function GET() {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Template Impor");
  sheet.columns = [
    { width: 15 },
    { width: 14 },
    { width: 22 },
    { width: 16 },
    { width: 32 },
  ];

  const header = sheet.addRow([
    "Tanggal",
    "Jenis",
    "Kategori",
    "Nominal",
    "Catatan",
  ]);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF104C2E" },
  };

  const today = getTodayWIB();
  sheet.addRow([today, "Pengeluaran", "Belanja Dapur", 85000, "Sayur & minyak goreng"]);
  sheet.addRow([today, "Pemasukan", "Gaji", 5000000, "Gaji bulanan"]);

  const buf = await workbook.xlsx.writeBuffer();
  return new NextResponse(new Uint8Array(buf as ArrayBuffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="Kanthong-Template-Impor.xlsx"',
    },
  });
}

const commitSchema = z.object({
  action: z.literal("commit"),
  familyId: z.string().uuid(),
  rows: z
    .array(
      z.object({
        tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        jenis: z.enum(["masuk", "keluar"]),
        categoryId: z.string().uuid(),
        nominal: z.number().int().positive().max(999_999_999_999),
        catatan: z.string().max(280).nullable().optional(),
      })
    )
    .min(1)
    .max(MAX_IMPORT_ROWS),
});

export async function POST(request: Request) {
  const ctx = await getActiveFamilyContext();
  if (!ctx || !ctx.family) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  const contentType = request.headers.get("content-type") ?? "";

  // MODE COMMIT: Simpan baris tervalidasi ke database
  if (contentType.includes("application/json")) {
    const body = await request.json().catch(() => null);
    const parsed = commitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data impor tidak valid." },
        { status: 400 }
      );
    }

    if (parsed.data.familyId !== ctx.family.id) {
      return NextResponse.json(
        { error: "ID keluarga tidak cocok." },
        { status: 403 }
      );
    }

    const supabase = await createClient();
    const insertRows = parsed.data.rows.map((r) => ({
      family_id: ctx.family!.id,
      user_id: ctx.userId,
      created_by: ctx.userId,
      tanggal: r.tanggal,
      jenis: r.jenis,
      category_id: r.categoryId,
      nominal: r.nominal,
      catatan: r.catatan?.trim() || null,
      pribadi: false,
      sumber_input: "import" as const,
      client_mutation_id: crypto.randomUUID(),
    }));

    // Sisipkan per batch 100 baris
    for (let i = 0; i < insertRows.length; i += 100) {
      const chunk = insertRows.slice(i, i + 100);
      const { error } = await supabase.from("transactions").insert(chunk);
      if (error) {
        metric("kanthong.import.excel", 0, { outcome: "error" });
        return NextResponse.json(
          { error: `Gagal mengimpor baris ${i + 1}: ${error.message}` },
          { status: 500 }
        );
      }
    }

    metric("kanthong.import.excel", insertRows.length, { outcome: "success" });
    revalidatePath("/");
    revalidatePath("/transaksi");
    revalidatePath("/anggaran");
    revalidatePath("/laporan");
    revalidatePath("/status");

    return NextResponse.json({ ok: true, importedCount: insertRows.length });
  }

  // MODE PREVIEW: Parse file .xlsx atau .csv dan petakan otomatis ke kategori keluarga
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "File Excel (.xlsx) atau CSV wajib diunggah." },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "Ukuran file maksimal 5 MB." },
        { status: 400 }
      );
    }

    let matrix: string[][] = [];
    const lowerName = file.name.toLowerCase();

    if (lowerName.endsWith(".csv")) {
      const text = await file.text();
      matrix = parseCsvLines(text);
    } else if (lowerName.endsWith(".xlsx")) {
      const workbook = new ExcelJS.Workbook();
      const arrayBuf = await file.arrayBuffer();
      await workbook.xlsx.load(arrayBuf);
      const sheet = workbook.worksheets[0];
      if (!sheet) {
        return NextResponse.json(
          { error: "File Excel tidak memiliki lembar kerja." },
          { status: 400 }
        );
      }
      sheet.eachRow((row) => {
        const vals: string[] = [];
        for (let c = 1; c <= row.cellCount; c++) {
          vals.push(cellToString(row.getCell(c).value));
        }
        if (vals.some((v) => v.length > 0)) {
          matrix.push(vals);
        }
      });
    } else {
      return NextResponse.json(
        { error: "Format didukung: .xlsx atau .csv." },
        { status: 400 }
      );
    }

    if (matrix.length < 2) {
      return NextResponse.json(
        { error: "File harus memiliki baris header dan minimal 1 baris data." },
        { status: 400 }
      );
    }

    const headers = matrix[0].map((h) => h.trim());
    const findCol = (pattern: RegExp, fallbackIdx: number) => {
      const idx = headers.findIndex((h) => pattern.test(h.toLowerCase()));
      return idx >= 0 ? idx : fallbackIdx;
    };

    const colTanggal = findCol(/tanggal|tgl|date|waktu/, 0);
    const colJenis = findCol(/jenis|tipe|type|arus/, -1);
    const colKategori = findCol(/kategori|category|pos/, -1);
    const colNominal = findCol(/nominal|jumlah|harga|total|amount|rp/, 1);
    const colCatatan = findCol(/catatan|keterangan|deskripsi|uraian|note|item/, -1);

    const supabase = await createClient();
    const { data: catData } = await supabase
      .from("categories")
      .select("*")
      .eq("family_id", ctx.family.id)
      .order("urutan", { ascending: true });
    const categories = (catData ?? []) as Category[];

    const parsedRows: Array<{
      tanggal: string;
      jenis: "masuk" | "keluar";
      categoryId: string;
      categoryName: string;
      nominal: number;
      catatan: string | null;
    }> = [];
    let skippedCount = 0;

    for (const rawRow of matrix.slice(1, MAX_IMPORT_ROWS + 1)) {
      const rawDate = rawRow[colTanggal] ?? "";
      const rawNom = rawRow[colNominal] ?? "";
      const rawJenis = colJenis >= 0 ? rawRow[colJenis] ?? "" : "";
      const rawCat = colKategori >= 0 ? rawRow[colKategori] ?? "" : "";
      const rawNote = colCatatan >= 0 ? rawRow[colCatatan] ?? "" : "";

      const tanggal = parseFlexibleDate(rawDate);
      const nominal = parseFlexibleNominal(rawNom);

      if (!tanggal || nominal <= 0) {
        skippedCount += 1;
        continue;
      }

      const jenis = parseJenis(rawJenis, rawNom);
      const matched = matchCategory(rawCat, jenis, categories);
      if (!matched) {
        skippedCount += 1;
        continue;
      }

      parsedRows.push({
        tanggal,
        jenis,
        categoryId: matched.id,
        categoryName: matched.nama,
        nominal,
        catatan: rawNote.slice(0, 280) || null,
      });
    }

    return NextResponse.json({
      headers,
      parsedRows,
      validCount: parsedRows.length,
      skippedCount,
      truncated: matrix.length - 1 > MAX_IMPORT_ROWS,
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal membaca file Excel/CSV. Pastikan format file valid." },
      { status: 500 }
    );
  }
}
