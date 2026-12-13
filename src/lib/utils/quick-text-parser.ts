import type { Category, TransactionType } from "@/types/database";

export interface QuickParsedTransaction {
  jenis: TransactionType;
  nominal: number;
  categoryId: string | null;
  categoryName: string | null;
  catatan: string;
}

const INCOME_KEYWORDS = [
  "gaji",
  "terima",
  "dapat",
  "dapet",
  "bonus",
  "thr",
  "uang saku",
  "kiriman",
  "pemasukan",
  "omzet",
  "omset",
  "jualan",
  "dagang",
  "laba",
  "transfer masuk",
  "cair",
];

const CATEGORY_KEYWORDS: Array<{
  categoryName: string;
  jenis: TransactionType;
  keywords: string[];
}> = [
  {
    categoryName: "Belanja Dapur",
    jenis: "keluar",
    keywords: [
      "sayur",
      "pasar",
      "beras",
      "minyak",
      "telur",
      "ayam",
      "ikan",
      "daging",
      "tempe",
      "tahu",
      "bumbu",
      "cabe",
      "cabai",
      "bawang",
      "gula",
      "garam",
      "buah",
      "lauk",
      "sembako",
      "dapur",
      "masak",
      "supermarket",
      "indomaret",
      "alfamart",
      "kelontong",
    ],
  },
  {
    categoryName: "Makan & Jajan",
    jenis: "keluar",
    keywords: [
      "makan",
      "jajan",
      "bakso",
      "soto",
      "mie",
      "mi ",
      "kopi",
      "teh",
      "es ",
      "sarapan",
      "nasi",
      "gorengan",
      "kue",
      "snack",
      "roti",
      "kafe",
      "cafe",
      "restoran",
      "warung makan",
      "warteg",
      "gofood",
      "grabfood",
      "shopeefood",
      "sate",
      "geprek",
      "cilok",
      "minum",
    ],
  },
  {
    categoryName: "Transport & Bensin",
    jenis: "keluar",
    keywords: [
      "bensin",
      "pertalite",
      "pertamax",
      "solar",
      "spbu",
      "pom",
      "parkir",
      "tol",
      "ojek",
      "gojek",
      "grab",
      "angkot",
      "kereta",
      "bus",
      "tiket",
      "servis",
      "service",
      "oli",
      "ban ",
      "cuci motor",
      "cuci mobil",
      "transport",
    ],
  },
  {
    categoryName: "Listrik",
    jenis: "keluar",
    keywords: ["listrik", "pln", "token"],
  },
  {
    categoryName: "Air/PDAM",
    jenis: "keluar",
    keywords: ["pdam", "air ", "galon", "aqua", "le minerale"],
  },
  {
    categoryName: "Pulsa & Internet",
    jenis: "keluar",
    keywords: [
      "pulsa",
      "kuota",
      "paket data",
      "internet",
      "wifi",
      "indihome",
      "biznet",
      "telkomsel",
      "indosat",
      "xl",
    ],
  },
  {
    categoryName: "Pendidikan",
    jenis: "keluar",
    keywords: [
      "sekolah",
      "spp",
      "kuliah",
      "buku",
      "les",
      "kursus",
      "alat tulis",
      "seragam",
      "fotokopi",
      "ukt",
    ],
  },
  {
    categoryName: "Kesehatan",
    jenis: "keluar",
    keywords: [
      "obat",
      "apotek",
      "apotik",
      "dokter",
      "klinik",
      "rumah sakit",
      "puskesmas",
      "vitamin",
      "periksa",
      "bpjs",
      "lab",
      "kesehatan",
    ],
  },
  {
    categoryName: "Arisan",
    jenis: "keluar",
    keywords: ["arisan"],
  },
  {
    categoryName: "Kondangan & Sumbangan",
    jenis: "keluar",
    keywords: [
      "kondangan",
      "sumbangan",
      "amplop",
      "buwuh",
      "nyumbang",
      "iuran rt",
      "iuran rw",
      "kas rt",
    ],
  },
  {
    categoryName: "Zakat/Infaq/Sedekah",
    jenis: "keluar",
    keywords: [
      "zakat",
      "infaq",
      "infak",
      "sedekah",
      "shodaqoh",
      "amal",
      "masjid",
      "donasi",
      "qurban",
    ],
  },
  {
    categoryName: "Cicilan",
    jenis: "keluar",
    keywords: [
      "cicilan",
      "angsuran",
      "kredit",
      "kpr",
      "paylater",
      "pinjaman",
      "kartu kredit",
    ],
  },
  {
    categoryName: "Rumah Tangga",
    jenis: "keluar",
    keywords: [
      "sabun",
      "sampo",
      "shampo",
      "deterjen",
      "pasta gigi",
      "odol",
      "tisu",
      "tissue",
      "gas",
      "elpiji",
      "lpg",
      "sampah",
      "iuran sampah",
      "sapu",
      "pel",
      "lampu",
      "perabot",
      "bangunan",
    ],
  },
  {
    categoryName: "Pakaian",
    jenis: "keluar",
    keywords: [
      "baju",
      "celana",
      "sepatu",
      "sandal",
      "jilbab",
      "kerudung",
      "jaket",
      "kaos",
      "pakaian",
      "laundry",
    ],
  },
  {
    categoryName: "Hiburan",
    jenis: "keluar",
    keywords: [
      "bioskop",
      "nonton",
      "netflix",
      "spotify",
      "game",
      "wisata",
      "jalan-jalan",
      "rekreasi",
      "liburan",
    ],
  },
  // Kategori Pemasukan
  {
    categoryName: "Gaji",
    jenis: "masuk",
    keywords: ["gaji", "upah", "honor"],
  },
  {
    categoryName: "Usaha/Dagang",
    jenis: "masuk",
    keywords: ["usaha", "dagang", "jualan", "omzet", "omset", "katering", "pesanan", "laba"],
  },
  {
    categoryName: "Uang Saku",
    jenis: "masuk",
    keywords: ["uang saku", "jajan masuk", "saku"],
  },
  {
    categoryName: "Bonus/THR",
    jenis: "masuk",
    keywords: ["bonus", "thr", "insentif", "komisi"],
  },
  {
    categoryName: "Kiriman Keluarga",
    jenis: "masuk",
    keywords: ["kiriman", "dari ayah", "dari ibu", "dari anak", "transfer keluarga"],
  },
];

const SPOKEN_UNITS: Record<string, number> = {
  satu: 1,
  dua: 2,
  tiga: 3,
  empat: 4,
  lima: 5,
  enam: 6,
  tujuh: 7,
  delapan: 8,
  sembilan: 9,
};

const SPOKEN_NUMBER_WORDS = new Set([
  ...Object.keys(SPOKEN_UNITS),
  "sepuluh",
  "sebelas",
  "belas",
  "puluh",
  "seratus",
  "ratus",
  "seribu",
  "ribu",
  "sejuta",
  "juta",
  "setengah",
]);

function extractSpokenNominal(input: string): {
  nominal: number;
  matchedSpan: string | null;
} {
  const tokenRegex = /[a-zA-Z]+/g;
  const tokens: Array<{ word: string; start: number; end: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = tokenRegex.exec(input)) !== null) {
    tokens.push({
      word: m[0].toLowerCase(),
      start: m.index,
      end: m.index + m[0].length,
    });
  }

  let bestNominal = 0;
  let bestSpan: string | null = null;

  let i = 0;
  while (i < tokens.length) {
    if (!SPOKEN_NUMBER_WORDS.has(tokens[i].word)) {
      i += 1;
      continue;
    }

    const startIdx = i;
    let endIdx = i;
    while (
      endIdx + 1 < tokens.length &&
      SPOKEN_NUMBER_WORDS.has(tokens[endIdx + 1].word)
    ) {
      endIdx += 1;
    }

    const slice = tokens.slice(startIdx, endIdx + 1);
    const hasScale = slice.some((t) =>
      ["ribu", "seribu", "juta", "sejuta", "ratus", "seratus"].includes(t.word)
    );

    if (hasScale) {
      let total = 0;
      let current = 0;
      let lastScale = 0;

      for (let j = 0; j < slice.length; j += 1) {
        const w = slice[j].word;
        const nextW = slice[j + 1]?.word;

        if (w in SPOKEN_UNITS) {
          current += SPOKEN_UNITS[w];
        } else if (w === "sepuluh") {
          current += 10;
        } else if (w === "sebelas") {
          current += 11;
        } else if (w === "belas") {
          current = current > 0 ? current + 10 : 10;
        } else if (w === "puluh") {
          const tens = current % 10 || 1;
          current = current - (current % 10) + tens * 10;
        } else if (w === "seratus") {
          current += 100;
        } else if (w === "ratus") {
          const hundreds = current % 10 || 1;
          current = current - (current % 10) + hundreds * 100;
        } else if (w === "setengah") {
          if (nextW === "juta") {
            total += 500_000;
            lastScale = 1_000_000;
            j += 1;
          } else if (nextW === "ribu") {
            total += 500;
            lastScale = 1_000;
            j += 1;
          } else if (lastScale === 1_000_000) {
            total += 500_000;
          } else if (lastScale === 1_000) {
            total += 500;
          }
        } else if (w === "seribu") {
          total += 1_000;
          lastScale = 1_000;
        } else if (w === "ribu") {
          total += (current || 1) * 1_000;
          current = 0;
          lastScale = 1_000;
        } else if (w === "sejuta") {
          total += 1_000_000;
          lastScale = 1_000_000;
        } else if (w === "juta") {
          total += (current || 1) * 1_000_000;
          current = 0;
          lastScale = 1_000_000;
        }
      }

      const value = total + current;
      if (value >= 500 && value > bestNominal) {
        bestNominal = value;
        bestSpan = input.slice(slice[0].start, slice[slice.length - 1].end);
      }
    }

    i = endIdx + 1;
  }

  return { nominal: bestNominal, matchedSpan: bestSpan };
}

function extractNominal(input: string): {
  nominal: number;
  matchedSpan: string | null;
} {
  const lower = input.toLowerCase();

  // 1. Format jutaan: "1,5jt", "2.5 juta", "10jt"
  const jtMatch = lower.match(
    /(?:rp\.?\s*)?(\d+(?:[.,]\d{1,2})?)\s*(?:juta|jt)\b/i
  );
  if (jtMatch) {
    const val = Number.parseFloat(jtMatch[1].replace(",", "."));
    if (Number.isFinite(val) && val > 0) {
      return { nominal: Math.round(val * 1_000_000), matchedSpan: jtMatch[0] };
    }
  }

  // 2. Format ribuan: "35rb", "35 ribu", "35.5rb", "50k"
  const rbMatch = lower.match(
    /(?:rp\.?\s*)?(\d+(?:[.,]\d{1,2})?)\s*(?:ribu|rb|k)\b/i
  );
  if (rbMatch) {
    const val = Number.parseFloat(rbMatch[1].replace(",", "."));
    if (Number.isFinite(val) && val > 0) {
      return { nominal: Math.round(val * 1_000), matchedSpan: rbMatch[0] };
    }
  }

  // 3. Format Rupiah penuh / angka bertitik: "Rp25.000", "Rp 87.500", "25.000", "35000"
  const fullMatch = lower.match(
    /(?:rp\.?\s*)(\d{1,3}(?:\.\d{3})+|\d{3,11})\b|\b(\d{1,3}(?:\.\d{3})+)\b|\b(\d{4,11})\b/i
  );
  if (fullMatch) {
    const rawNum = fullMatch[1] || fullMatch[2] || fullMatch[3] || "";
    const num = Number.parseInt(rawNum.replace(/\./g, ""), 10);
    if (Number.isFinite(num) && num > 0) {
      return { nominal: num, matchedSpan: fullMatch[0] };
    }
  }

  // 4. Ungkapan lisan Bahasa Indonesia ("seratus lima puluh ribu", "dua juta setengah", dll.)
  return extractSpokenNominal(input);
}

export function parseQuickIndonesianText(
  rawText: string,
  categories: Category[]
): QuickParsedTransaction {
  const trimmed = rawText.trim();
  const lower = trimmed.toLowerCase();

  const { nominal, matchedSpan } = extractNominal(trimmed);

  // Deteksi pemasukan vs pengeluaran
  const isIncome = INCOME_KEYWORDS.some((kw) => lower.includes(kw));
  const jenis: TransactionType = isIncome ? "masuk" : "keluar";

  const scopedCategories = categories.filter(
    (c) => c.jenis === jenis && c.aktif
  );

  // 1. Cek kecocokan langsung terhadap nama kategori keluarga
  let matchedCategory = scopedCategories.find((c) =>
    lower.includes(c.nama.toLowerCase())
  );

  // 2. Cek tabel kata kunci rumah tangga Indonesia
  if (!matchedCategory) {
    for (const rule of CATEGORY_KEYWORDS) {
      if (rule.jenis !== jenis) continue;
      if (rule.keywords.some((kw) => lower.includes(kw))) {
        matchedCategory = scopedCategories.find(
          (c) => c.nama.toLowerCase() === rule.categoryName.toLowerCase()
        );
        if (matchedCategory) break;
      }
    }
  }

  // Bersihkan angka nominal dari catatan agar rapi (mis. "beli sayur 35rb" -> "Beli sayur")
  let cleanedNote = trimmed;
  if (matchedSpan) {
    const idx = cleanedNote.toLowerCase().indexOf(matchedSpan.toLowerCase());
    if (idx >= 0) {
      cleanedNote =
        `${cleanedNote.slice(0, idx)} ${cleanedNote.slice(idx + matchedSpan.length)}`
          .replace(/\b(seharga|harga|total|rp)\b\s*$/i, "")
          .replace(/\s+/g, " ")
          .trim();
    }
  }
  if (cleanedNote.length > 0) {
    cleanedNote = cleanedNote[0].toUpperCase() + cleanedNote.slice(1);
  }

  return {
    jenis,
    nominal,
    categoryId: matchedCategory?.id ?? null,
    categoryName: matchedCategory?.nama ?? null,
    catatan: cleanedNote,
  };
}
