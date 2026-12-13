"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import {
  X,
  Camera,
  Lock,
  Delete,
  Loader2,
  Check,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  AlertCircle,
  Mic,
  MicOff,
  Wand2,
} from "lucide-react";
import {
  createTransactionAction,
  updateTransactionAction,
} from "@/features/transactions/actions";
import { useOfflineSync } from "@/components/pwa/offline-sync-provider";
import { getCategoryIcon } from "@/lib/utils/category-icons";
import { compressReceiptImage } from "@/lib/utils/image-compress";
import { parseQuickIndonesianText } from "@/lib/utils/quick-text-parser";
import {
  formatRupiah,
  getTodayWIB,
  parseDigitsToNominal,
} from "@/lib/utils/format";
import type { Category, TransactionRow, TransactionType } from "@/types/database";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<SpeechRecognitionAlternativeLike>>;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface QuickEntrySheetProps {
  open: boolean;
  onClose: () => void;
  familyId: string;
  categories: Category[];
  usageCount: Record<string, number>;
  editingTransaction?: TransactionRow | null;
  duplicateFrom?: TransactionRow | null;
  onSaved?: () => void;
}

const QUICK_ADD_AMOUNTS = [
  { label: "+10rb", value: 10_000 },
  { label: "+20rb", value: 20_000 },
  { label: "+50rb", value: 50_000 },
  { label: "+100rb", value: 100_000 },
];

export function QuickEntrySheet({
  open,
  onClose,
  familyId,
  categories,
  usageCount,
  editingTransaction,
  duplicateFrom,
  onSaved,
}: QuickEntrySheetProps) {
  const isEditing = Boolean(editingTransaction);
  const seedTx = editingTransaction ?? duplicateFrom ?? null;

  const [jenis, setJenis] = useState<TransactionType>(
    seedTx?.jenis ?? "keluar"
  );
  const [digits, setDigits] = useState<string>(
    seedTx ? String(seedTx.nominal) : ""
  );
  const [categoryId, setCategoryId] = useState<string>(
    seedTx?.category_id ?? ""
  );
  const [tanggal, setTanggal] = useState<string>(
    editingTransaction?.tanggal ?? getTodayWIB()
  );
  const [catatan, setCatatan] = useState<string>(seedTx?.catatan ?? "");
  const [pribadi, setPribadi] = useState<boolean>(seedTx?.pribadi ?? false);
  const [fotoStrukPath, setFotoStrukPath] = useState<string | null>(
    editingTransaction?.foto_struk_path ?? null
  );
  const [pendingReceiptBlob, setPendingReceiptBlob] = useState<Blob | null>(null);
  const [pendingReceiptMime, setPendingReceiptMime] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const { isOnline, enqueueOfflineTransaction } = useOfflineSync();
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [showOptionalDetails, setShowOptionalDetails] = useState(
    Boolean(seedTx?.catatan || seedTx?.pribadi)
  );
  const [quickText, setQuickText] = useState("");
  const [quickFeedback, setQuickFeedback] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [sumberInput, setSumberInput] = useState<"manual" | "voice">("manual");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const speechRef = useRef<SpeechRecognitionInstanceLike | null>(null);

  const sortedCategories = useMemo(() => {
    return categories
      .filter((c) => c.jenis === jenis && (c.aktif || c.id === categoryId))
      .sort((a, b) => {
        const diff = (usageCount[b.id] ?? 0) - (usageCount[a.id] ?? 0);
        if (diff !== 0) return diff;
        return a.urutan - b.urutan;
      });
  }, [categories, jenis, usageCount, categoryId]);

  const effectiveCategoryId =
    sortedCategories.some((c) => c.id === categoryId)
      ? categoryId
      : sortedCategories[0]?.id ?? "";

  const visibleCategories = showAllCategories
    ? sortedCategories
    : sortedCategories.slice(0, 8);

  const nominal = parseDigitsToNominal(digits);

  if (!open) return null;

  function appendKey(key: string) {
    setError(null);
    if (key === "BACKSPACE") {
      setDigits((prev) => prev.slice(0, -1));
      return;
    }
    setDigits((prev) => {
      if (prev === "0") return key === "000" ? "0" : key;
      const next = `${prev}${key}`;
      if (next.length > 11) return prev;
      return next;
    });
  }

  function addQuickAmount(delta: number) {
    setError(null);
    const next = Math.min(nominal + delta, 999_999_999_999);
    setDigits(String(next));
  }

  function applyQuickText(raw: string, fromVoice = false) {
    const trimmed = raw.trim();
    if (!trimmed) return;
    setError(null);
    const parsed = parseQuickIndonesianText(trimmed, categories);
    setJenis(parsed.jenis);
    if (parsed.nominal > 0) {
      setDigits(String(parsed.nominal));
    }
    if (parsed.categoryId) {
      setCategoryId(parsed.categoryId);
    }
    if (parsed.catatan) {
      setCatatan(parsed.catatan);
      setShowOptionalDetails(true);
    }
    if (fromVoice) {
      setSumberInput("voice");
    }
    const parts: string[] = [];
    if (parsed.categoryName) parts.push(parsed.categoryName);
    if (parsed.nominal > 0) parts.push(formatRupiah(parsed.nominal));
    setQuickFeedback(
      parts.length > 0
        ? `Terdeteksi: ${parts.join(" · ")} — cek lalu tekan Simpan.`
        : "Teks masuk ke catatan. Silakan isi nominal di keypad."
    );
  }

  function handleVoiceToggle() {
    if (isListening && speechRef.current) {
      speechRef.current.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstanceLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike;
    };
    const RecognitionCtor =
      win.SpeechRecognition ?? win.webkitSpeechRecognition;

    if (!RecognitionCtor) {
      setError(
        "Browser ini belum mendukung input suara. Anda tetap bisa mengetik cepat seperti \"beli sayur 35rb\"."
      );
      return;
    }

    setError(null);
    setQuickFeedback(null);
    const recognition = new RecognitionCtor();
    recognition.lang = "id-ID";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript ?? "";
      if (transcript) {
        setQuickText(transcript);
        applyQuickText(transcript, true);
      }
    };
    recognition.onerror = () => {
      setIsListening(false);
      setError("Suara tidak tertangkap. Coba ucapkan lagi lebih jelas.");
    };
    recognition.onend = () => {
      setIsListening(false);
    };

    speechRef.current = recognition;
    setIsListening(true);
    recognition.start();
  }

  async function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    setError(null);
    setUploadingPhoto(true);
    try {
      const compressed = await compressReceiptImage(rawFile, 1500, 0.82);

      // Saat offline, simpan foto terkompresi di memori agar ikut masuk antrean IndexedDB
      if (!navigator.onLine && !isEditing) {
        setPendingReceiptBlob(compressed);
        setPendingReceiptMime(compressed.type);
        setFotoStrukPath(null);
        return;
      }

      const formData = new FormData();
      formData.append("file", compressed);
      formData.append("familyId", familyId);

      const res = await fetch("/api/receipts/upload", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as { path?: string; error?: string };
      if (!res.ok || !json.path) {
        throw new Error(json.error ?? "Gagal mengunggah foto struk.");
      }
      setFotoStrukPath(json.path);
      setPendingReceiptBlob(null);
      setPendingReceiptMime(null);
    } catch (err) {
      if (!navigator.onLine && !isEditing) {
        try {
          const compressed = await compressReceiptImage(rawFile, 1500, 0.82);
          setPendingReceiptBlob(compressed);
          setPendingReceiptMime(compressed.type);
          return;
        } catch {
          // fall through
        }
      }
      setError(
        err instanceof Error ? err.message : "Gagal mengunggah foto struk."
      );
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function handleSubmit() {
    if (nominal <= 0) {
      setError("Masukkan nominal lebih dari Rp0.");
      return;
    }
    if (!effectiveCategoryId) {
      setError("Pilih kategori transaksi terlebih dahulu.");
      return;
    }

    setError(null);
    const chosenCat = sortedCategories.find((c) => c.id === effectiveCategoryId);
    const mutationId = crypto.randomUUID();

    // Simpan ke antrean offline IndexedDB jika sedang tanpa sinyal
    if (!isEditing && (!isOnline || (typeof navigator !== "undefined" && !navigator.onLine))) {
      startTransition(async () => {
        await enqueueOfflineTransaction({
          clientMutationId: mutationId,
          familyId,
          jenis,
          nominal,
          categoryId: effectiveCategoryId,
          categoryName: chosenCat?.nama ?? "Kategori",
          tanggal,
          catatan: catatan.trim() || null,
          pribadi,
          receiptBlob: pendingReceiptBlob,
          receiptMimeType: pendingReceiptMime,
        });
        onSaved?.();
        onClose();
      });
      return;
    }

    startTransition(async () => {
      try {
        const res =
          isEditing && editingTransaction
            ? await updateTransactionAction({
                id: editingTransaction.id,
                familyId,
                jenis,
                nominal,
                categoryId: effectiveCategoryId,
                tanggal,
                catatan: catatan.trim() || null,
                fotoStrukPath,
                pribadi,
              })
            : await createTransactionAction({
                familyId,
                jenis,
                nominal,
                categoryId: effectiveCategoryId,
                tanggal,
                catatan: catatan.trim() || null,
                fotoStrukPath,
                pribadi,
                sumberInput,
                clientMutationId: mutationId,
              });

        if (!res.ok) {
          setError(res.error ?? "Gagal menyimpan transaksi.");
          return;
        }

        onSaved?.();
        onClose();
      } catch {
        // Fallback otomatis ke antrean offline jika jaringan terputus di tengah jalan
        if (!isEditing) {
          await enqueueOfflineTransaction({
            clientMutationId: mutationId,
            familyId,
            jenis,
            nominal,
            categoryId: effectiveCategoryId,
            categoryName: chosenCat?.nama ?? "Kategori",
            tanggal,
            catatan: catatan.trim() || null,
            pribadi,
            receiptBlob: pendingReceiptBlob,
            receiptMimeType: pendingReceiptMime,
          });
          onSaved?.();
          onClose();
          return;
        }
        setError("Koneksi terputus saat menyimpan perubahan. Coba lagi saat sinyal stabil.");
      }
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? "Edit Transaksi" : "Catat Transaksi"}
    >
      <div className="flex max-h-[95dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-[#FAFAF7] shadow-2xl sm:rounded-3xl">
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-[#E7E5DF] bg-white px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#57534E] hover:bg-[#F2F1EB]"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="grid grid-cols-2 rounded-full bg-[#F2F1EB] p-1 text-sm font-bold">
            <button
              type="button"
              onClick={() => {
                setJenis("keluar");
                setCategoryId("");
              }}
              className={`rounded-full px-4 py-1.5 transition ${
                jenis === "keluar"
                  ? "bg-[#DC2626] text-white shadow-xs"
                  : "text-[#57534E]"
              }`}
            >
              Pengeluaran
            </button>
            <button
              type="button"
              onClick={() => {
                setJenis("masuk");
                setCategoryId("");
              }}
              className={`rounded-full px-4 py-1.5 transition ${
                jenis === "masuk"
                  ? "bg-[#15803D] text-white shadow-xs"
                  : "text-[#57534E]"
              }`}
            >
              Pemasukan
            </button>
          </div>

          <div className="w-10" />
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
          {error && (
            <div className="flex items-center gap-2 rounded-2xl border border-[#FECACA] bg-[#FEE2E2] px-3.5 py-2.5 text-sm text-[#991B1B]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Input Cepat Suara / Teks Bebas (PRD 6.2 & Tahap 4) */}
          {!isEditing && (
            <div className="rounded-2xl border border-[#E7E5DF] bg-white p-2.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleVoiceToggle}
                  title={isListening ? "Hentikan suara" : "Bicara untuk catat cepat"}
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                    isListening
                      ? "animate-pulse bg-[#DC2626] text-white"
                      : "bg-[#DCFCE7] text-[#15803D] hover:bg-[#BBF7D0]"
                  }`}
                >
                  {isListening ? (
                    <MicOff className="h-4 w-4" />
                  ) : (
                    <Mic className="h-4 w-4" />
                  )}
                </button>
                <input
                  type="text"
                  value={quickText}
                  onChange={(e) => setQuickText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      applyQuickText(quickText, false);
                    }
                  }}
                  placeholder={
                    isListening
                      ? "Mendengarkan... ucapkan mis. beli sayur 35rb"
                      : 'Teks/suara cepat: "beli sayur 35rb"'
                  }
                  className="min-h-9 flex-1 bg-transparent px-1 text-xs font-medium text-[#1C1917] outline-none placeholder:text-[#A8A29E]"
                />
                {quickText.trim().length > 0 && (
                  <button
                    type="button"
                    onClick={() => applyQuickText(quickText, false)}
                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl bg-[#15803D] px-2.5 text-[11px] font-bold text-white hover:bg-[#166534]"
                  >
                    <Wand2 className="h-3 w-3" />
                    <span>Isi</span>
                  </button>
                )}
              </div>
              {quickFeedback && (
                <p className="mt-1.5 rounded-lg bg-[#DCFCE7]/60 px-2.5 py-1 text-[11px] font-semibold text-[#166534]">
                  {quickFeedback}
                </p>
              )}
            </div>
          )}

          {/* Display Nominal Besar */}
          <div className="rounded-2xl border border-[#E7E5DF] bg-white px-4 py-3.5 text-center">
            <p className="text-xs font-medium text-[#57534E]">
              {isEditing ? "Ubah Nominal" : "Nominal (Rupiah)"}
            </p>
            <p
              className={`tabular-rupiah mt-1 text-3xl font-extrabold tracking-tight ${
                nominal === 0
                  ? "text-[#A8A29E]"
                  : jenis === "keluar"
                    ? "text-[#1C1917]"
                    : "text-[#15803D]"
              }`}
            >
              {formatRupiah(nominal)}
            </p>

            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
              {QUICK_ADD_AMOUNTS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => addQuickAmount(item.value)}
                  className="rounded-full border border-[#E7E5DF] bg-[#FAFAF7] px-3 py-1 text-xs font-semibold text-[#1C1917] transition hover:border-[#15803D] hover:bg-[#DCFCE7]/50 active:scale-95"
                >
                  {item.label}
                </button>
              ))}
              {nominal > 0 && (
                <button
                  type="button"
                  onClick={() => setDigits("")}
                  className="rounded-full px-2.5 py-1 text-xs font-semibold text-[#DC2626] hover:bg-[#FEE2E2]"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Grid Kategori (Sering Dipakai di Atas) */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold tracking-wide text-[#57534E] uppercase">
                Pilih Kategori
              </span>
              {sortedCategories.length > 8 && (
                <button
                  type="button"
                  onClick={() => setShowAllCategories((v) => !v)}
                  className="flex items-center gap-1 text-xs font-semibold text-[#15803D]"
                >
                  <span>
                    {showAllCategories
                      ? "Tampilkan ringkas"
                      : `Lihat semua (${sortedCategories.length})`}
                  </span>
                  {showAllCategories ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </div>

            <div className="grid grid-cols-4 gap-2">
              {visibleCategories.map((cat) => {
                const Icon = getCategoryIcon(cat.ikon);
                const selected = cat.id === effectiveCategoryId;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryId(cat.id)}
                    className={`flex flex-col items-center justify-start gap-1.5 rounded-2xl border p-2 text-center transition active:scale-95 ${
                      selected
                        ? "border-[#15803D] bg-[#DCFCE7]/60 shadow-xs ring-1 ring-[#15803D]"
                        : "border-[#E7E5DF] bg-white hover:border-[#D6D3CB]"
                    }`}
                  >
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-2xs"
                      style={{ backgroundColor: cat.warna }}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="line-clamp-2 text-[11px] leading-tight font-semibold text-[#1C1917]">
                      {cat.nama}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Baris Detail Opsional (Tanggal, Catatan, Foto Struk, Pribadi) */}
          <div className="rounded-2xl border border-[#E7E5DF] bg-white p-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                aria-label="Tanggal transaksi"
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="cursor-pointer rounded-xl bg-[#FAFAF7] px-3 py-2 text-xs font-semibold text-[#1C1917] ring-1 ring-[#E7E5DF] outline-none focus:ring-[#15803D]"
              />

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingPhoto}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold ring-1 transition ${
                  fotoStrukPath || pendingReceiptBlob
                    ? "bg-[#DCFCE7] text-[#15803D] ring-[#15803D]/30"
                    : "bg-[#FAFAF7] text-[#1C1917] ring-[#E7E5DF]"
                }`}
              >
                {uploadingPhoto ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : fotoStrukPath || pendingReceiptBlob ? (
                  <ImageIcon className="h-3.5 w-3.5" />
                ) : (
                  <Camera className="h-3.5 w-3.5 text-[#57534E]" />
                )}
                <span>
                  {fotoStrukPath || pendingReceiptBlob
                    ? "Struk terlampir"
                    : "Foto struk"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setPribadi((v) => !v)}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold ring-1 transition ${
                  pribadi
                    ? "bg-[#FEF3C7] text-[#92400E] ring-[#D97706]/40"
                    : "bg-[#FAFAF7] text-[#57534E] ring-[#E7E5DF]"
                }`}
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Pribadi</span>
              </button>

              <button
                type="button"
                onClick={() => setShowOptionalDetails((v) => !v)}
                className="ml-auto text-xs font-semibold text-[#15803D]"
              >
                {showOptionalDetails ? "Tutup catatan" : "+ Catatan"}
              </button>
            </div>

            {showOptionalDetails && (
              <div className="mt-2.5 space-y-2 border-t border-[#E7E5DF] pt-2.5">
                <input
                  type="text"
                  maxLength={280}
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="Contoh: Beli sayur & tempe di pasar, token listrik..."
                  className="min-h-11 w-full rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] px-3.5 text-sm text-[#1C1917] outline-none focus:border-[#15803D] focus:bg-white"
                />
                {pribadi && (
                  <p className="text-[11px] text-[#92400E]">
                    Transaksi Pribadi: nominal tetap masuk total keluarga, tapi
                    catatan & foto struk hanya bisa dilihat oleh Anda dan Admin.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Custom Large Numeric Keypad + CTA Simpan */}
        <div className="border-t border-[#E7E5DF] bg-white px-4 pt-3 pb-4">
          <div className="grid grid-cols-3 gap-2">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9", "000", "0", "BACKSPACE"].map(
              (key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => appendKey(key)}
                  className="flex h-12 items-center justify-center rounded-2xl border border-[#E7E5DF] bg-[#FAFAF7] text-xl font-bold text-[#1C1917] transition hover:bg-[#F2F1EB] active:scale-95"
                >
                  {key === "BACKSPACE" ? (
                    <Delete className="h-5 w-5 text-[#57534E]" />
                  ) : (
                    key
                  )}
                </button>
              )
            )}
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={isPending || uploadingPhoto}
            className={`mt-3 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl text-base font-bold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-60 ${
              jenis === "keluar"
                ? "bg-[#15803D] hover:bg-[#166534]"
                : "bg-[#0F766E] hover:bg-[#115E59]"
            }`}
          >
            {isPending ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <>
                <Check className="h-5 w-5" />
                <span>
                  {isEditing
                    ? "Simpan Perubahan"
                    : jenis === "keluar"
                      ? "Simpan Pengeluaran"
                      : "Simpan Pemasukan"}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
