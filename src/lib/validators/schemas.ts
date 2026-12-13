import { z } from "zod";

export const createFamilySchema = z.object({
  namaKeluarga: z
    .string()
    .trim()
    .min(2, "Nama keluarga minimal 2 karakter")
    .max(60, "Nama keluarga maksimal 60 karakter"),
});

export const joinFamilySchema = z.object({
  kodeUndangan: z
    .string()
    .trim()
    .min(4, "Kode undangan tidak valid")
    .max(20, "Kode undangan tidak valid"),
});

export const categorySchema = z.object({
  familyId: z.string().uuid(),
  nama: z
    .string()
    .trim()
    .min(1, "Nama kategori wajib diisi")
    .max(40, "Nama kategori maksimal 40 karakter"),
  jenis: z.enum(["masuk", "keluar"]),
  ikon: z.string().trim().min(1).max(32),
  warna: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Format warna hex tidak valid"),
  aktif: z.boolean().optional(),
});

export const transactionSchema = z.object({
  familyId: z.string().uuid(),
  jenis: z.enum(["masuk", "keluar"]),
  nominal: z
    .number()
    .int("Nominal harus berupa angka bulat Rupiah")
    .positive("Nominal harus lebih dari Rp0")
    .max(999_999_999_999, "Nominal terlalu besar"),
  categoryId: z.string().uuid("Pilih kategori terlebih dahulu"),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal tidak valid"),
  catatan: z.string().trim().max(280, "Catatan maksimal 280 karakter").optional().nullable(),
  fotoStrukPath: z.string().trim().max(300).optional().nullable(),
  pribadi: z.boolean().default(false),
  clientMutationId: z.string().uuid().optional(),
});

export const updateTransactionSchema = z.object({
  id: z.string().uuid(),
  familyId: z.string().uuid(),
  jenis: z.enum(["masuk", "keluar"]),
  nominal: z.number().int().positive().max(999_999_999_999),
  categoryId: z.string().uuid(),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  catatan: z.string().trim().max(280).optional().nullable(),
  fotoStrukPath: z.string().trim().max(300).optional().nullable(),
  pribadi: z.boolean(),
});

export const updateProfileSchema = z.object({
  nama: z.string().trim().min(2, "Nama minimal 2 karakter").max(60),
  noHp: z.string().trim().max(20).optional().nullable(),
});

export const budgetSchema = z.object({
  familyId: z.string().uuid(),
  categoryId: z.string().uuid("Pilih kategori pengeluaran."),
  bulan: z.string().regex(/^\d{4}-\d{2}$/, "Format bulan tidak valid (YYYY-MM)."),
  batasNominal: z
    .number()
    .int("Batas anggaran harus berupa Rupiah bulat.")
    .positive("Batas anggaran harus lebih dari Rp0.")
    .max(999_999_999_999, "Batas anggaran terlalu besar."),
});

export const recurringTransactionSchema = z.object({
  familyId: z.string().uuid(),
  jenis: z.enum(["masuk", "keluar"]),
  nominal: z
    .number()
    .int("Nominal harus berupa Rupiah bulat.")
    .positive("Nominal harus lebih dari Rp0.")
    .max(999_999_999_999, "Nominal terlalu besar."),
  categoryId: z.string().uuid("Pilih kategori terlebih dahulu."),
  catatan: z.string().trim().max(280, "Catatan maksimal 280 karakter").optional().nullable(),
  frekuensi: z.enum(["harian", "mingguan", "bulanan", "tahunan"]),
  tanggalBerikutnya: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal tidak valid."),
});
