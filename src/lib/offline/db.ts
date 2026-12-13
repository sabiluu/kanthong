import Dexie, { type EntityTable } from "dexie";

export interface PendingTransaction {
  clientMutationId: string;
  familyId: string;
  jenis: "masuk" | "keluar";
  nominal: number;
  categoryId: string;
  categoryName: string;
  tanggal: string;
  catatan: string | null;
  pribadi: boolean;
  receiptBlob?: Blob | null;
  receiptMimeType?: string | null;
  createdAt: string;
  retryCount: number;
  lastError?: string | null;
}

class KanthongOfflineDB extends Dexie {
  pendingTransactions!: EntityTable<PendingTransaction, "clientMutationId">;

  constructor() {
    super("kanthong-offline-v1");
    this.version(1).stores({
      pendingTransactions: "clientMutationId, familyId, createdAt",
    });
  }
}

let _db: KanthongOfflineDB | null = null;

export function getOfflineDb(): KanthongOfflineDB | null {
  if (typeof window === "undefined") return null;
  if (!_db) {
    _db = new KanthongOfflineDB();
  }
  return _db;
}
