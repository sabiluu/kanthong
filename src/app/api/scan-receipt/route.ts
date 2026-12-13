import { NextResponse } from "next/server";
import { generateText, Output } from "ai";
import { createGoogle } from "@ai-sdk/google";
import { metric } from "@vercel/functions";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  ReceiptExtractionSchema,
  buildReceiptCrossCheck,
  type ReceiptExtraction,
} from "@/lib/ai/receipt-schema";
import { getTodayWIB } from "@/lib/utils/format";
import type { Category } from "@/types/database";

export const maxDuration = 60;

const ALLOWED_TYPES: Record<string, string> = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
};

const MAX_BYTES = 4 * 1024 * 1024;

// Jalur 1 (Gratis tanpa kartu kredit): Google AI Studio Gemini Free Tier
const DEFAULT_GEMINI_MODELS = [
  "gemini-2.5-flash",
  "gemini-flash-latest",
  "gemini-2.5-flash-lite",
];

// Jalur 2 (Opsional): Vercel AI Gateway (membutuhkan kredit / verifikasi pembayaran)
const DEFAULT_GATEWAY_MODEL = "anthropic/claude-sonnet-5.5";
const GATEWAY_FALLBACK_MODELS = [
  "google/gemini-3.8-flash",
  "anthropic/claude-haiku-5.5",
];

const RECEIPT_INSTRUCTIONS =
  "Kamu adalah asisten pencatatan keuangan rumah tangga Indonesia yang sangat teliti membaca struk kasir (Indomaret, Alfamart, supermarket, SPBU, restoran), nota tulisan tangan warung/pasar/toko bangunan, tagihan listrik/PDAM, serta tangkapan layar bukti bayar QRIS, e-wallet (GoPay, OVO, DANA, ShopeePay), atau transfer bank.\n" +
  "Aturan wajib:\n" +
  "1. Semua angka dalam Rupiah bulat (tanpa desimal, tanpa titik pemisah). Contoh: Rp87.500 -> 87500.\n" +
  "2. 'total' adalah total akhir yang benar-benar dibayar pelanggan (setelah diskon, pajak/PPN, dan biaya layanan).\n" +
  "3. Jika angka tidak terbaca atau foto buram, setel total = null atau tingkat_keyakinan = 'rendah' dan jelaskan di alasan_ragu. Jangan mengarang angka.\n" +
  "4. Untuk kategori_saran dan kategori per item, WAJIB pilih persis dari daftar kategori keluarga yang diberikan.\n" +
  "5. Contoh pemetaan: apotek/obat -> Kesehatan, SPBU/Pertalite/Pertamax/parkir/tol -> Transport & Bensin, bahan masakan/sayur/minyak/beras -> Belanja Dapur, sabun/deterjen/tisu -> Rumah Tangga, PLN/token -> Listrik, PDAM -> Air/PDAM.";

async function runReceiptExtraction(params: {
  todayWIB: string;
  categoryNames: string[];
  mediaType: string;
  bytes: Uint8Array;
}): Promise<{
  extraction: ReceiptExtraction;
  modelUsed: string;
  provider: "gemini_direct" | "vercel_ai_gateway";
}> {
  const userMessageText =
    `Tanggal hari ini (WIB): ${params.todayWIB}.\n` +
    `Daftar kategori pengeluaran keluarga yang tersedia: ${params.categoryNames.join(", ")}.\n` +
    "Baca gambar nota/bukti transaksi ini dan ekstrak datanya sesuai skema JSON.";

  const messages = [
    {
      role: "user" as const,
      content: [
        { type: "text" as const, text: userMessageText },
        {
          type: "file" as const,
          mediaType: params.mediaType,
          data: params.bytes,
        },
      ],
    },
  ];

  const geminiApiKey =
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();

  if (geminiApiKey) {
    const google = createGoogle({ apiKey: geminiApiKey });
    const configuredModel = process.env.GEMINI_MODEL?.trim();
    const candidates = configuredModel
      ? Array.from(new Set([configuredModel, ...DEFAULT_GEMINI_MODELS]))
      : DEFAULT_GEMINI_MODELS;

    let lastError: unknown = null;
    for (const modelId of candidates) {
      try {
        const result = await generateText({
          model: google(modelId),
          instructions: RECEIPT_INSTRUCTIONS,
          output: Output.object({
            schema: ReceiptExtractionSchema,
          }),
          messages,
        });

        return {
          extraction: result.output,
          modelUsed: result.response?.modelId || modelId,
          provider: "gemini_direct",
        };
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        console.error(`[scan-receipt] Gemini model ${modelId} failed:`, msg);
        // Jangan ulangi jika API key tidak valid
        if (/api[_\s]?key|invalid.*key|permission_denied|unauthorized/i.test(msg)) {
          throw err;
        }
      }
    }

    throw lastError ?? new Error("Semua model Gemini gagal merespons.");
  }

  const primaryModel = process.env.AI_GATEWAY_MODEL || DEFAULT_GATEWAY_MODEL;
  const aiResult = await generateText({
    model: primaryModel,
    instructions: RECEIPT_INSTRUCTIONS,
    output: Output.object({
      schema: ReceiptExtractionSchema,
    }),
    messages,
    providerOptions: {
      gateway: {
        models: GATEWAY_FALLBACK_MODELS,
        tags: ["kanthong", "scan-receipt"],
      },
    },
  });

  return {
    extraction: aiResult.output,
    modelUsed: aiResult.response?.modelId || primaryModel,
    provider: "vercel_ai_gateway",
  };
}

export async function POST(request: Request) {
  const startedAt = performance.now();

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Silakan masuk terlebih dahulu." },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const familyId = String(formData.get("familyId") ?? "").trim();

    if (!(file instanceof File) || !familyId) {
      return NextResponse.json(
        { error: "Foto nota dan ID keluarga wajib dikirim." },
        { status: 400 }
      );
    }

    const ext = ALLOWED_TYPES[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Format foto harus JPG, PNG, atau WebP." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Ukuran foto maksimal 4 MB." },
        { status: 400 }
      );
    }

    // Verifikasi keanggotaan, kuota harian keluarga, dan daftar kategori aktif secara paralel
    const todayWIB = getTodayWIB();
    const startOfTodayWIB = `${todayWIB}T00:00:00+07:00`;

    const [familyRes, scanCountRes, categoriesRes] = await Promise.all([
      supabase
        .from("families")
        .select("id, daily_scan_limit")
        .eq("id", familyId)
        .maybeSingle(),
      supabase
        .from("ai_scan_logs")
        .select("id", { count: "exact", head: true })
        .eq("family_id", familyId)
        .gte("created_at", startOfTodayWIB),
      supabase
        .from("categories")
        .select("*")
        .eq("family_id", familyId)
        .eq("jenis", "keluar")
        .eq("aktif", true)
        .order("urutan", { ascending: true }),
    ]);

    if (!familyRes.data) {
      return NextResponse.json(
        { error: "Anda tidak memiliki akses ke grup keluarga ini." },
        { status: 403 }
      );
    }

    const dailyLimit = Number(familyRes.data.daily_scan_limit ?? 20);
    const usedToday = scanCountRes.count ?? 0;

    if (usedToday >= dailyLimit) {
      metric("kanthong.ai.scan_receipt", 1, { outcome: "quota_exceeded" });
      return NextResponse.json(
        {
          error: `Batas scan nota harian keluarga (${dailyLimit}x/hari) sudah tercapai. Anda tetap bisa mencatat secara manual lewat tombol + Catat.`,
        },
        { status: 429 }
      );
    }

    const expenseCategories = (categoriesRes.data ?? []) as Category[];
    const categoryNames = expenseCategories.map((c) => c.nama);

    const bytes = new Uint8Array(await file.arrayBuffer());
    const storagePath = `${familyId}/${crypto.randomUUID()}.${ext}`;

    // Unggah foto ke private Storage bucket secara paralel dengan pembacaan AI
    const admin = createAdminClient();

    const uploadPromise = admin.storage
      .from("receipts")
      .upload(storagePath, bytes, {
        contentType: file.type,
        upsert: false,
      });

    const aiPromise = runReceiptExtraction({
      todayWIB,
      categoryNames,
      mediaType: file.type,
      bytes,
    });

    const [uploadResult, aiResult] = await Promise.all([
      uploadPromise,
      aiPromise,
    ]);

    const latencyMs = Math.round(performance.now() - startedAt);

    if (uploadResult.error) {
      throw new Error(`Upload foto gagal: ${uploadResult.error.message}`);
    }

    const { extraction, modelUsed, provider } = aiResult;
    const crossCheck = buildReceiptCrossCheck(extraction, expenseCategories);
    const scanStatus =
      extraction.foto_tidak_terbaca || extraction.total === null
        ? "failed"
        : crossCheck.needsReviewFields.length > 0
          ? "low_confidence"
          : "success";

    // Catat log scan ke database (non-fatal jika gagal insert log)
    await supabase.from("ai_scan_logs").insert({
      family_id: familyId,
      user_id: user.id,
      model: modelUsed,
      latency_ms: latencyMs,
      confidence: extraction.tingkat_keyakinan,
      status: scanStatus,
    });

    metric("kanthong.ai.scan_receipt", 1, {
      outcome: scanStatus,
      confidence: extraction.tingkat_keyakinan,
      provider,
    });
    metric("kanthong.ai.scan_receipt_ms", latencyMs, {
      outcome: scanStatus,
      provider,
    });

    return NextResponse.json({
      storagePath,
      extraction,
      crossCheck,
      modelUsed,
      latencyMs,
      remainingQuota: Math.max(0, dailyLimit - usedToday - 1),
      dailyLimit,
    });
  } catch (err) {
    const latencyMs = Math.round(performance.now() - startedAt);
    console.error("[scan-receipt] failed:", err);
    metric("kanthong.ai.scan_receipt", 1, { outcome: "error" });
    metric("kanthong.ai.scan_receipt_ms", latencyMs, { outcome: "error" });

    const message =
      err instanceof Error ? err.message : "Gagal membaca nota dengan AI.";
    const isRateLimit =
      /429|resource_exhausted|rate[\s_-]?limit|too many requests|quota/i.test(
        message
      );
    const isAuthOrCreditError =
      /unauthorized|authentication|api[\s_-]?key|credit|insufficient_funds|customer_verification|oidc|permission_denied|401|402|403/i.test(
        message
      );

    return NextResponse.json(
      {
        error: isRateLimit
          ? "Batas permintaan AI sementara tercapai. Tunggu sekitar 1 menit lalu coba lagi, atau catat manual."
          : isAuthOrCreditError
            ? "Layanan AI belum aktif. Pastikan GEMINI_API_KEY (gratis dari Google AI Studio) sudah dipasang di Environment Variables Vercel, atau aktifkan kredit Vercel AI Gateway."
            : "Gagal membaca nota. Pastikan foto cukup jelas dan coba lagi, atau catat manual.",
      },
      { status: isRateLimit ? 429 : isAuthOrCreditError ? 503 : 500 }
    );
  }
}
