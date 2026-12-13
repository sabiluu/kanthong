import { NextResponse } from "next/server";
import { generateText, Output } from "ai";
import { metric } from "@vercel/functions";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  ReceiptExtractionSchema,
  buildReceiptCrossCheck,
} from "@/lib/ai/receipt-schema";
import { getTodayWIB } from "@/lib/utils/format";
import type { Category } from "@/types/database";

const ALLOWED_TYPES: Record<string, string> = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
};

const MAX_BYTES = 4 * 1024 * 1024;
const DEFAULT_PRIMARY_MODEL = "anthropic/claude-sonnet-5.5";
const FALLBACK_MODELS = [
  "google/gemini-3.8-flash",
  "anthropic/claude-haiku-5.5",
];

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
    const primaryModel = process.env.AI_GATEWAY_MODEL || DEFAULT_PRIMARY_MODEL;

    const uploadPromise = admin.storage
      .from("receipts")
      .upload(storagePath, bytes, {
        contentType: file.type,
        upsert: false,
      });

    const aiPromise = generateText({
      model: primaryModel,
      instructions:
        "Kamu adalah asisten pencatatan keuangan rumah tangga Indonesia yang sangat teliti membaca struk kasir (Indomaret, Alfamart, supermarket, SPBU, restoran), nota tulisan tangan warung/pasar/toko bangunan, tagihan listrik/PDAM, serta tangkapan layar bukti bayar QRIS, e-wallet (GoPay, OVO, DANA, ShopeePay), atau transfer bank.\n" +
        "Aturan wajib:\n" +
        "1. Semua angka dalam Rupiah bulat (tanpa desimal, tanpa titik pemisah). Contoh: Rp87.500 -> 87500.\n" +
        "2. 'total' adalah total akhir yang benar-benar dibayar pelanggan (setelah diskon, pajak/PPN, dan biaya layanan).\n" +
        "3. Jika angka tidak terbaca atau foto buram, setel total = null atau tingkat_keyakinan = 'rendah' dan jelaskan di alasan_ragu. Jangan mengarang angka.\n" +
        "4. Untuk kategori_saran dan kategori per item, WAJIB pilih persis dari daftar kategori keluarga yang diberikan.\n" +
        "5. Contoh pemetaan: apotek/obat -> Kesehatan, SPBU/Pertalite/Pertamax/parkir/tol -> Transport & Bensin, bahan masakan/sayur/minyak/beras -> Belanja Dapur, sabun/deterjen/tisu -> Rumah Tangga, PLN/token -> Listrik, PDAM -> Air/PDAM.",
      output: Output.object({
        schema: ReceiptExtractionSchema,
      }),
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text:
                `Tanggal hari ini (WIB): ${todayWIB}.\n` +
                `Daftar kategori pengeluaran keluarga yang tersedia: ${categoryNames.join(", ")}.\n` +
                "Baca gambar nota/bukti transaksi ini dan ekstrak datanya sesuai skema JSON.",
            },
            {
              type: "file",
              mediaType: file.type,
              data: bytes,
            },
          ],
        },
      ],
      providerOptions: {
        gateway: {
          models: FALLBACK_MODELS,
          tags: ["kanthong", "scan-receipt"],
        },
      },
    });

    const [uploadResult, aiResult] = await Promise.all([
      uploadPromise,
      aiPromise,
    ]);

    const latencyMs = Math.round(performance.now() - startedAt);

    if (uploadResult.error) {
      throw new Error(`Upload foto gagal: ${uploadResult.error.message}`);
    }

    const extraction = aiResult.output;
    const crossCheck = buildReceiptCrossCheck(extraction, expenseCategories);
    const modelUsed = aiResult.response?.modelId || primaryModel;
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
    });
    metric("kanthong.ai.scan_receipt_ms", latencyMs, { outcome: scanStatus });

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
    metric("kanthong.ai.scan_receipt", 1, { outcome: "error" });
    metric("kanthong.ai.scan_receipt_ms", latencyMs, { outcome: "error" });

    const message =
      err instanceof Error ? err.message : "Gagal membaca nota dengan AI.";
    const isAuthError =
      /unauthorized|authentication|api key|credit|oidc/i.test(message);

    return NextResponse.json(
      {
        error: isAuthError
          ? "Layanan AI Gateway belum terotentikasi atau kredit habis. Pastikan deployment terhubung ke Vercel AI Gateway."
          : "Gagal membaca nota. Pastikan foto cukup jelas dan coba lagi, atau catat manual.",
      },
      { status: isAuthError ? 503 : 500 }
    );
  }
}
