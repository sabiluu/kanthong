"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useRouter } from "next/navigation";
import { WifiOff, RefreshCw, Clock, Trash2 } from "lucide-react";
import { getOfflineDb, type PendingTransaction } from "@/lib/offline/db";
import { formatRupiah, formatTanggalRelatif } from "@/lib/utils/format";

interface OfflineSyncContextValue {
  isOnline: boolean;
  isSyncing: boolean;
  pendingItems: PendingTransaction[];
  enqueueOfflineTransaction: (
    item: Omit<PendingTransaction, "createdAt" | "retryCount" | "lastError">
  ) => Promise<void>;
  removePendingItem: (clientMutationId: string) => Promise<void>;
  syncNow: () => Promise<void>;
}

const OfflineSyncContext = createContext<OfflineSyncContextValue>({
  isOnline: true,
  isSyncing: false,
  pendingItems: [],
  enqueueOfflineTransaction: async () => {},
  removePendingItem: async () => {},
  syncNow: async () => {},
});

export function useOfflineSync() {
  return useContext(OfflineSyncContext);
}

function subscribeOnlineStatus(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOnlineSnapshot() {
  return navigator.onLine;
}

function getServerOnlineSnapshot() {
  return true;
}

export function OfflineSyncProvider({
  familyId,
  children,
}: {
  familyId: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerOnlineSnapshot
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [pendingItems, setPendingItems] = useState<PendingTransaction[]>([]);
  const syncingRef = useRef(false);

  const reloadQueue = useCallback(async () => {
    const db = getOfflineDb();
    if (!db) return;
    const rows = await db.pendingTransactions
      .where("familyId")
      .equals(familyId)
      .sortBy("createdAt");
    setPendingItems(rows.reverse());
  }, [familyId]);

  const syncNow = useCallback(async () => {
    if (syncingRef.current) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;

    const db = getOfflineDb();
    if (!db) return;

    const rows = await db.pendingTransactions
      .where("familyId")
      .equals(familyId)
      .sortBy("createdAt");

    if (rows.length === 0) return;

    syncingRef.current = true;
    setIsSyncing(true);
    let syncedAny = false;

    try {
      for (const item of rows) {
        if (typeof navigator !== "undefined" && !navigator.onLine) break;

        let fotoStrukPath: string | null = null;
        try {
          if (item.receiptBlob) {
            const formData = new FormData();
            const ext =
              item.receiptMimeType === "image/png"
                ? "png"
                : item.receiptMimeType === "image/jpeg"
                  ? "jpg"
                  : "webp";
            const file = new File([item.receiptBlob], `struk.${ext}`, {
              type: item.receiptMimeType || "image/webp",
            });
            formData.append("file", file);
            formData.append("familyId", item.familyId);

            const uploadRes = await fetch("/api/receipts/upload", {
              method: "POST",
              body: formData,
            });
            if (!uploadRes.ok) {
              throw new Error("Gagal mengunggah foto struk tertunda.");
            }
            const uploadJson = (await uploadRes.json()) as { path?: string };
            fotoStrukPath = uploadJson.path ?? null;
          }

          const syncRes = await fetch("/api/transactions/sync", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              familyId: item.familyId,
              jenis: item.jenis,
              nominal: item.nominal,
              categoryId: item.categoryId,
              tanggal: item.tanggal,
              catatan: item.catatan,
              fotoStrukPath,
              pribadi: item.pribadi,
              clientMutationId: item.clientMutationId,
            }),
          });

          if (!syncRes.ok) {
            const errJson = (await syncRes.json().catch(() => ({}))) as {
              error?: string;
            };
            throw new Error(errJson.error ?? "Gagal menyinkronkan transaksi.");
          }

          await db.pendingTransactions.delete(item.clientMutationId);
          syncedAny = true;
        } catch (err) {
          await db.pendingTransactions.update(item.clientMutationId, {
            retryCount: item.retryCount + 1,
            lastError:
              err instanceof Error ? err.message : "Menunggu koneksi stabil.",
          });
        }
      }
    } finally {
      syncingRef.current = false;
      setIsSyncing(false);
      await reloadQueue();
      if (syncedAny) {
        router.refresh();
      }
    }
  }, [familyId, reloadQueue, router]);

  const enqueueOfflineTransaction = useCallback(
    async (
      item: Omit<PendingTransaction, "createdAt" | "retryCount" | "lastError">
    ) => {
      const db = getOfflineDb();
      if (!db) return;
      await db.pendingTransactions.put({
        ...item,
        createdAt: new Date().toISOString(),
        retryCount: 0,
        lastError: null,
      });
      await reloadQueue();
    },
    [reloadQueue]
  );

  const removePendingItem = useCallback(
    async (clientMutationId: string) => {
      const db = getOfflineDb();
      if (!db) return;
      await db.pendingTransactions.delete(clientMutationId);
      await reloadQueue();
    },
    [reloadQueue]
  );

  useEffect(() => {
    let active = true;
    const db = getOfflineDb();

    async function hydrateAndSync() {
      if (!db) return;
      const rows = await db.pendingTransactions
        .where("familyId")
        .equals(familyId)
        .sortBy("createdAt");
      if (!active) return;
      setPendingItems(rows.reverse());
      if (rows.length > 0 && navigator.onLine) {
        await syncNow();
      }
    }

    void hydrateAndSync();

    const handleOnline = () => {
      void syncNow();
    };

    window.addEventListener("online", handleOnline);
    return () => {
      active = false;
      window.removeEventListener("online", handleOnline);
    };
  }, [familyId, syncNow]);

  return (
    <OfflineSyncContext.Provider
      value={{
        isOnline,
        isSyncing,
        pendingItems,
        enqueueOfflineTransaction,
        removePendingItem,
        syncNow,
      }}
    >
      {children}
    </OfflineSyncContext.Provider>
  );
}

export function OfflineStatusBanner() {
  const { isOnline, isSyncing, pendingItems, syncNow, removePendingItem } =
    useOfflineSync();

  if (isOnline && pendingItems.length === 0) return null;

  return (
    <div className="mb-3 space-y-2">
      {!isOnline && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-[#F59E0B]/40 bg-[#FEF3C7] px-3.5 py-2.5 text-xs font-semibold text-[#92400E]">
          <WifiOff className="h-4 w-4 shrink-0 text-[#D97706]" />
          <span>
            Sedang offline — catatan baru disimpan di HP &amp; otomatis terkirim
            saat sinyal kembali.
          </span>
        </div>
      )}

      {pendingItems.length > 0 && (
        <div className="rounded-2xl border border-[#E7E5DF] bg-white p-3.5 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#92400E]">
              <Clock className="h-4 w-4 text-[#D97706]" />
              <span>
                {isSyncing
                  ? `Menyinkronkan ${pendingItems.length} catatan...`
                  : `${pendingItems.length} catatan menunggu sinyal`}
              </span>
            </div>
            {isOnline && (
              <button
                type="button"
                onClick={() => void syncNow()}
                disabled={isSyncing}
                className="inline-flex items-center gap-1 rounded-lg bg-[#DCFCE7] px-2.5 py-1 text-[11px] font-bold text-[#15803D]"
              >
                <RefreshCw
                  className={`h-3 w-3 ${isSyncing ? "animate-spin" : ""}`}
                />
                <span>Kirim sekarang</span>
              </button>
            )}
          </div>

          <div className="mt-2 divide-y divide-[#F2F1EB]">
            {pendingItems.map((item) => (
              <div
                key={item.clientMutationId}
                className="flex items-center justify-between gap-2 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-bold text-[#1C1917]">
                    {item.categoryName}
                  </p>
                  <p className="truncate text-[11px] text-[#57534E]">
                    {formatTanggalRelatif(item.tanggal)}
                    {item.catatan ? ` · ${item.catatan}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={`tabular-rupiah font-extrabold ${
                      item.jenis === "masuk"
                        ? "text-[#15803D]"
                        : "text-[#DC2626]"
                    }`}
                  >
                    {formatRupiah(item.nominal, {
                      showSign: true,
                      jenis: item.jenis,
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={() => void removePendingItem(item.clientMutationId)}
                    title="Batalkan antrean"
                    className="rounded-lg p-1 text-[#A8A29E] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
