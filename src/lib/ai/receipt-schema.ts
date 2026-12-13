import { z } from "zod";
import type { Category } from "@/types/database";

export const ReceiptItemSchema = z.object({
  nama: z.string().describe("Nama barang atau jasa yang tertera pada nota"),
  harga: z.number().describe("Harga total untuk baris barang ini dalam Rupiah bulat"),
  kategori: z
    .string()
    .describe("Nama kategori yang paling cocok dari daftar kategori keluarga"),
});

export const ReceiptExtractionSchema = z.object({
  foto_tidak_terbaca: z
    .boolean()
    .describe("True jika foto terlalu buram, gelap, terpotong, atau bukan nota/bukti bayar"),
  nama_toko: z
    .string()
    .describe("Nama toko, warung, SPBU, merchant, atau penyedia tagihan (kosongkan jika tidak terlihat)"),
  tanggal: z
    .string()
    .nullable()
    .describe("Tanggal transaksi format YYYY-MM-DD jika terbaca, atau null jika tidak terbaca"),
  total: z
    .number()
    .nullable()
    .describe(
      "Total akhir yang dibayar dalam Rupiah bulat (sudah memperhitungkan diskon, pajak/PPN, dan biaya layanan). Null jika tidak terbaca."
    ),
  diskon: z
    .number()
    .describe("Total potongan/diskon dalam Rupiah bulat (0 jika tidak ada)"),
  pajak: z
    .number()
    .describe("Total pajak/PPN dalam Rupiah bulat (0 jika tidak ada)"),
  biaya_layanan: z
    .number()
    .describe("Total biaya admin/layanan/ongkir dalam Rupiah bulat (0 jika tidak ada)"),
  items: z
    .array(ReceiptItemSchema)
    .describe("Daftar rincian barang beserta harganya bila terbaca; array kosong bila tidak ada rincian"),
  kategori_saran: z
    .string()
    .describe("Satu kategori utama yang paling cocok dari daftar kategori keluarga"),
  tingkat_keyakinan: z
    .enum(["tinggi", "sedang", "rendah"])
    .describe("Tingkat keyakinan pembacaan total dan detail nota"),
  alasan_ragu: z
    .string()
    .nullable()
    .describe("Penjelasan singkat dalam bahasa Indonesia jika ada bagian kurang jelas atau meragukan"),
});

export type ReceiptExtraction = z.infer<typeof ReceiptExtractionSchema>;

export interface SplitSuggestion {
  categoryId: string;
  categoryName: string;
  nominal: number;
  itemsSummary: string;
}

export interface ReceiptCrossCheck {
  needsReviewFields: Array<"total" | "tanggal" | "nama_toko" | "kategori">;
  warningMessage: string | null;
  matchedCategoryId: string;
  itemsSum: number;
  computedTotal: number | null;
  splitSuggestions: SplitSuggestion[];
}

export function matchCategoryByName(
  suggestedName: string,
  expenseCategories: Category[]
): Category | undefined {
  const normalized = suggestedName.trim().toLowerCase();
  if (!normalized) return expenseCategories[0];

  const exact = expenseCategories.find(
    (c) => c.nama.trim().toLowerCase() === normalized
  );
  if (exact) return exact;

  const partial = expenseCategories.find(
    (c) =>
      c.nama.toLowerCase().includes(normalized) ||
      normalized.includes(c.nama.toLowerCase())
  );
  if (partial) return partial;

  const fallback = expenseCategories.find(
    (c) => c.nama.toLowerCase() === "lain-lain"
  );
  return fallback ?? expenseCategories[0];
}

export function buildReceiptCrossCheck(
  extraction: ReceiptExtraction,
  expenseCategories: Category[]
): ReceiptCrossCheck {
  const needsReviewFields: Array<"total" | "tanggal" | "nama_toko" | "kategori"> = [];
  const warnings: string[] = [];

  const total =
    extraction.total !== null && Number.isFinite(extraction.total)
      ? Math.round(extraction.total)
      : null;

  if (extraction.foto_tidak_terbaca || total === null || total <= 0) {
    needsReviewFields.push("total");
    warnings.push(
      "Total belanja belum terbaca jelas. Anda bisa foto ulang atau isi nominal secara manual."
    );
  } else if (extraction.tingkat_keyakinan !== "tinggi") {
    needsReviewFields.push("total");
    warnings.push(
      extraction.alasan_ragu ||
        "Beberapa angka kurang jelas — mohon pastikan total sesuai dengan nota."
    );
  }

  const itemsSum = extraction.items.reduce(
    (acc, item) => acc + Math.max(0, Math.round(item.harga || 0)),
    0
  );

  let computedTotal: number | null = null;
  if (extraction.items.length > 0 && itemsSum > 0) {
    computedTotal = Math.max(
      0,
      itemsSum -
        Math.round(extraction.diskon || 0) +
        Math.round(extraction.pajak || 0) +
        Math.round(extraction.biaya_layanan || 0)
    );

    if (total !== null && Math.abs(computedTotal - total) > 500) {
      if (!needsReviewFields.includes("total")) {
        needsReviewFields.push("total");
      }
      warnings.push(
        `Jumlah rincian barang (Rp${new Intl.NumberFormat("id-ID").format(computedTotal)}) berbeda dengan total nota (Rp${new Intl.NumberFormat("id-ID").format(total)}). Cek ulang totalnya.`
      );
    }
  }

  if (!extraction.tanggal || !/^\d{4}-\d{2}-\d{2}$/.test(extraction.tanggal)) {
    needsReviewFields.push("tanggal");
  }

  if (!extraction.nama_toko.trim()) {
    needsReviewFields.push("nama_toko");
  }

  const matchedMain = matchCategoryByName(
    extraction.kategori_saran,
    expenseCategories
  );
  if (!matchedMain) {
    needsReviewFields.push("kategori");
  }

  // Hitung saran pecah kategori jika nota berisi >= 2 kategori berbeda (PRD 14)
  const grouped = new Map<
    string,
    { categoryId: string; categoryName: string; rawSum: number; names: string[] }
  >();

  for (const item of extraction.items) {
    const price = Math.round(item.harga || 0);
    if (price <= 0) continue;
    const matched = matchCategoryByName(item.kategori, expenseCategories) ?? matchedMain;
    if (!matched) continue;
    const entry = grouped.get(matched.id) ?? {
      categoryId: matched.id,
      categoryName: matched.nama,
      rawSum: 0,
      names: [],
    };
    entry.rawSum += price;
    if (item.nama.trim()) entry.names.push(item.nama.trim());
    grouped.set(matched.id, entry);
  }

  let splitSuggestions: SplitSuggestion[] = [];
  if (grouped.size >= 2 && total !== null && total > 0) {
    const entries = Array.from(grouped.values()).sort(
      (a, b) => b.rawSum - a.rawSum
    );
    const totalRaw = entries.reduce((acc, e) => acc + e.rawSum, 0);

    // Distribusikan diskon/pajak/selisih secara proporsional agar total pecahan tepat sama dengan total akhir
    let allocated = 0;
    splitSuggestions = entries.map((entry, idx) => {
      let nominal: number;
      if (idx === entries.length - 1) {
        nominal = Math.max(1, total - allocated);
      } else {
        nominal = Math.max(1, Math.round((entry.rawSum / totalRaw) * total));
        allocated += nominal;
      }
      return {
        categoryId: entry.categoryId,
        categoryName: entry.categoryName,
        nominal,
        itemsSummary: entry.names.slice(0, 3).join(", "),
      };
    });
  }

  return {
    needsReviewFields,
    warningMessage: warnings.length > 0 ? warnings[0] : null,
    matchedCategoryId: matchedMain?.id ?? expenseCategories[0]?.id ?? "",
    itemsSum,
    computedTotal,
    splitSuggestions,
  };
}
