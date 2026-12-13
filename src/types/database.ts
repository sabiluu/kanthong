export type TransactionType = "masuk" | "keluar";
export type FamilyRole = "admin" | "anggota";
export type InputSource =
  | "manual"
  | "scan"
  | "voice"
  | "recurring"
  | "import"
  | "whatsapp";

export interface Profile {
  id: string;
  nama: string;
  no_hp: string | null;
  email: string | null;
  avatar_url: string | null;
  mode_sederhana: boolean;
  reminder_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface Family {
  id: string;
  nama_keluarga: string;
  kode_undangan: string;
  reminder_time: string;
  timezone: string;
  daily_scan_limit: number;
  created_by: string;
  created_at: string;
}

export interface FamilyMember {
  id: string;
  family_id: string;
  user_id: string;
  peran: FamilyRole;
  wajib_catat: boolean;
  joined_at: string;
  profile?: Profile;
}

export interface Category {
  id: string;
  family_id: string;
  nama: string;
  jenis: TransactionType;
  ikon: string;
  warna: string;
  urutan: number;
  aktif: boolean;
  created_at: string;
}

export interface TransactionRow {
  id: string;
  client_mutation_id: string | null;
  family_id: string;
  user_id: string;
  jenis: TransactionType;
  nominal: number;
  category_id: string;
  tanggal: string;
  catatan: string | null;
  foto_struk_path: string | null;
  pribadi: boolean;
  rincian_tersembunyi?: boolean;
  sumber_input: InputSource;
  hasil_ai: Record<string, unknown> | null;
  dikoreksi_pengguna: boolean;
  split_group_id: string | null;
  recurring_id: string | null;
  created_by: string;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface TransactionAuditLog {
  id: string;
  transaction_id: string;
  family_id: string;
  changed_by: string;
  action: "update" | "delete";
  old_data: Record<string, unknown>;
  new_data: Record<string, unknown> | null;
  created_at: string;
  changer_nama?: string;
}

export interface DailyCheckin {
  id: string;
  family_id: string;
  user_id: string;
  tanggal: string;
  status: "ada_transaksi" | "tidak_ada_pengeluaran";
  created_at: string;
}

export interface BudgetRow {
  id: string;
  family_id: string;
  category_id: string;
  bulan: string;
  batas_nominal: number;
  notified_80_at: string | null;
  notified_100_at: string | null;
  created_at: string;
}

export type RecurringFrequency = "harian" | "mingguan" | "bulanan" | "tahunan";

export interface RecurringTransactionRow {
  id: string;
  family_id: string;
  user_id: string;
  jenis: TransactionType;
  nominal: number;
  category_id: string;
  catatan: string | null;
  frekuensi: RecurringFrequency;
  tanggal_berikutnya: string;
  aktif: boolean;
  created_at: string;
}
