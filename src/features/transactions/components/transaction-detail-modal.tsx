"use client";

import { useState, useTransition } from "react";
import {
  X,
  Pencil,
  Trash2,
  Copy,
  Lock,
  Image as ImageIcon,
  History,
  Loader2,
  Calendar,
  User,
  AlertCircle,
} from "lucide-react";
import {
  deleteTransactionAction,
  getTransactionAuditLogsAction,
} from "@/features/transactions/actions";
import { CategoryIcon } from "@/lib/utils/category-icons";
import {
  formatRupiah,
  formatTanggalID,
  formatWaktuID,
} from "@/lib/utils/format";
import { QuickEntrySheet } from "@/features/transactions/components/quick-entry-sheet";
import type {
  Category,
  FamilyMember,
  TransactionAuditLog,
  TransactionRow,
} from "@/types/database";

interface TransactionDetailModalProps {
  transaction: TransactionRow | null;
  onClose: () => void;
  familyId: string;
  currentUserId: string;
  isAdmin: boolean;
  categories: Category[];
  members: FamilyMember[];
  usageCount: Record<string, number>;
}

export function TransactionDetailModal(props: TransactionDetailModalProps) {
  if (!props.transaction) return null;
  return (
    <TransactionDetailContent
      key={props.transaction.id}
      {...props}
      activeTx={props.transaction}
    />
  );
}

function TransactionDetailContent({
  activeTx,
  onClose,
  familyId,
  currentUserId,
  isAdmin,
  categories,
  members,
  usageCount,
}: Omit<TransactionDetailModalProps, "transaction"> & {
  activeTx: TransactionRow;
}) {
  const [editing, setEditing] = useState(false);
  const [duplicating, setDuplicating] = useState(false);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [loadingReceipt, setLoadingReceipt] = useState(false);
  const [auditLogs, setAuditLogs] = useState<TransactionAuditLog[] | null>(null);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const category = categories.find((c) => c.id === activeTx.category_id);
  const member = members.find((m) => m.user_id === activeTx.user_id);
  const canModify = activeTx.user_id === currentUserId || isAdmin;
  const hidden = Boolean(activeTx.rincian_tersembunyi);

  if (editing) {
    return (
      <QuickEntrySheet
        open
        onClose={() => setEditing(false)}
        onSaved={onClose}
        familyId={familyId}
        categories={categories}
        usageCount={usageCount}
        editingTransaction={activeTx}
      />
    );
  }

  if (duplicating) {
    return (
      <QuickEntrySheet
        open
        onClose={() => setDuplicating(false)}
        onSaved={onClose}
        familyId={familyId}
        categories={categories}
        usageCount={usageCount}
        duplicateFrom={activeTx}
      />
    );
  }

  async function handleLoadReceipt() {
    if (receiptUrl) return;
    setLoadingReceipt(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/receipts/url?transactionId=${encodeURIComponent(activeTx.id)}&familyId=${encodeURIComponent(familyId)}`
      );
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        setError(json.error ?? "Gagal memuat foto struk.");
      } else {
        setReceiptUrl(json.url);
      }
    } catch {
      setError("Gagal memuat foto struk.");
    } finally {
      setLoadingReceipt(false);
    }
  }

  async function handleLoadAudit() {
    setLoadingAudit(true);
    setError(null);
    const res = await getTransactionAuditLogsAction(activeTx.id, familyId);
    if (!res.ok) {
      setError(res.error ?? "Gagal memuat riwayat perubahan.");
    } else {
      setAuditLogs(res.data ?? []);
    }
    setLoadingAudit(false);
  }

  function handleDelete() {
    setError(null);
    startTransition(async () => {
      const res = await deleteTransactionAction(activeTx.id, familyId);
      if (!res.ok) {
        setError(res.error ?? "Gagal menghapus transaksi.");
        return;
      }
      onClose();
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Detail Transaksi"
    >
      <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span
              className="flex h-11 w-11 items-center justify-center rounded-2xl text-white"
              style={{ backgroundColor: category?.warna ?? "#15803D" }}
            >
              <CategoryIcon name={category?.ikon ?? "tag"} className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-base font-bold text-[#1C1917]">
                {category?.nama ?? "Kategori"}
              </h3>
              <p className="text-xs text-[#57534E]">
                {activeTx.jenis === "masuk" ? "Pemasukan" : "Pengeluaran"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex h-9 w-9 items-center justify-center rounded-full text-[#57534E] hover:bg-[#F2F1EB]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 rounded-2xl bg-[#FAFAF7] p-4 text-center">
          <p
            className={`tabular-rupiah text-3xl font-extrabold ${
              activeTx.jenis === "masuk" ? "text-[#15803D]" : "text-[#DC2626]"
            }`}
          >
            {formatRupiah(Number(activeTx.nominal), {
              showSign: true,
              jenis: activeTx.jenis,
            })}
          </p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-3 text-xs text-[#57534E]">
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              {formatTanggalID(activeTx.tanggal)}
            </span>
            <span className="inline-flex items-center gap-1">
              <User className="h-3.5 w-3.5" />
              {member?.profile?.nama ?? "Anggota"}
            </span>
            {activeTx.pribadi && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2 py-0.5 font-semibold text-[#92400E]">
                <Lock className="h-3 w-3" />
                Pribadi
              </span>
            )}
          </div>
        </div>

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-[#FEE2E2] px-3 py-2 text-xs text-[#991B1B]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Catatan & Foto Struk */}
        <div className="mt-4 space-y-3">
          {hidden ? (
            <div className="flex items-start gap-2.5 rounded-2xl border border-[#FDE68A] bg-[#FEF3C7]/60 p-3.5 text-xs text-[#92400E]">
              <Lock className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                Transaksi ini ditandai <strong>Pribadi</strong>. Nominalnya tetap
                masuk ke total keluarga, tetapi catatan dan foto struk hanya
                terlihat oleh pembuat transaksi dan Admin.
              </p>
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-[#E7E5DF] p-3.5">
                <p className="text-[11px] font-semibold text-[#57534E] uppercase">
                  Catatan
                </p>
                <p className="mt-1 text-sm text-[#1C1917]">
                  {activeTx.catatan || "Tidak ada catatan."}
                </p>
              </div>

              {activeTx.foto_struk_path && (
                <div className="rounded-2xl border border-[#E7E5DF] p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#1C1917]">
                      Foto Struk Terlampir
                    </span>
                    {!receiptUrl && (
                      <button
                        type="button"
                        onClick={handleLoadReceipt}
                        disabled={loadingReceipt}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#DCFCE7] px-3 py-1.5 text-xs font-bold text-[#15803D]"
                      >
                        {loadingReceipt ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <ImageIcon className="h-3.5 w-3.5" />
                        )}
                        <span>Lihat Foto</span>
                      </button>
                    )}
                  </div>
                  {receiptUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={receiptUrl}
                      alt="Foto struk transaksi"
                      className="mt-3 max-h-72 w-full rounded-xl bg-[#FAFAF7] object-contain"
                    />
                  )}
                </div>
              )}
            </>
          )}

          {/* Riwayat Perubahan (Audit Log PRD 6.2) */}
          {!hidden && (
            <div className="rounded-2xl border border-[#E7E5DF] p-3.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#57534E]">
                  <History className="h-3.5 w-3.5" />
                  Riwayat Perubahan
                </span>
                {auditLogs === null && (
                  <button
                    type="button"
                    onClick={handleLoadAudit}
                    disabled={loadingAudit}
                    className="text-xs font-semibold text-[#15803D] hover:underline"
                  >
                    {loadingAudit ? "Memuat..." : "Lihat riwayat"}
                  </button>
                )}
              </div>

              {auditLogs !== null && (
                <div className="mt-2.5 space-y-2">
                  {auditLogs.length === 0 ? (
                    <p className="text-xs text-[#57534E]">
                      Belum pernah diubah sejak dicatat (
                      {formatWaktuID(activeTx.created_at)}).
                    </p>
                  ) : (
                    auditLogs.map((log) => (
                      <div
                        key={log.id}
                        className="rounded-xl bg-[#FAFAF7] p-2.5 text-xs text-[#1C1917]"
                      >
                        <p className="font-semibold">
                          Diubah oleh {log.changer_nama} ·{" "}
                          <span className="font-normal text-[#57534E]">
                            {formatWaktuID(log.created_at)}
                          </span>
                        </p>
                        <p className="mt-0.5 text-[#57534E]">
                          Nominal sebelumnya:{" "}
                          {formatRupiah(Number(log.old_data.nominal ?? 0))}
                          {log.new_data?.nominal !== undefined &&
                          log.new_data.nominal !== log.old_data.nominal
                            ? ` → ${formatRupiah(Number(log.new_data.nominal))}`
                            : ""}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Tombol Salin, Edit & Hapus */}
        <div className="mt-5 space-y-2.5">
          {!hidden && !confirmDelete && (
            <button
              type="button"
              onClick={() => setDuplicating(true)}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-[#15803D]/30 bg-[#DCFCE7]/50 text-sm font-bold text-[#15803D] hover:bg-[#DCFCE7]"
            >
              <Copy className="h-4 w-4" />
              <span>Salin Transaksi untuk Hari Ini</span>
            </button>
          )}

          {canModify && (
            <>
              {confirmDelete ? (
                <div className="rounded-2xl border border-[#FECACA] bg-[#FEE2E2]/60 p-3.5">
                  <p className="text-xs font-semibold text-[#991B1B]">
                    Yakin hapus transaksi ini? Riwayat penghapusan tetap dicatat.
                  </p>
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="min-h-10 rounded-xl bg-white text-xs font-bold text-[#1C1917]"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={handleDelete}
                      disabled={isPending}
                      className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-[#DC2626] text-xs font-bold text-white"
                    >
                      {isPending ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <span>Ya, Hapus</span>
                      )}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-[#E7E5DF] bg-[#FAFAF7] text-sm font-bold text-[#1C1917] hover:bg-[#F2F1EB]"
                  >
                    <Pencil className="h-4 w-4" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-[#FECACA] bg-[#FEE2E2]/50 text-sm font-bold text-[#DC2626] hover:bg-[#FEE2E2]"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Hapus</span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
