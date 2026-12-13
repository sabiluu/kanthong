import { NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const ALLOWED_TYPES: Record<string, string> = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
};

const MAX_BYTES = 4 * 1024 * 1024; // 4 MB

export async function POST(request: Request) {
  const startedAt = performance.now();

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Autentikasi diperlukan" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const familyId = String(formData.get("familyId") ?? "").trim();

    if (!(file instanceof File) || !familyId) {
      return NextResponse.json(
        { error: "File foto dan familyId wajib dikirim." },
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

    // Pastikan user benar-benar anggota keluarga tersebut
    const { data: membership } = await supabase
      .from("family_members")
      .select("id")
      .eq("family_id", familyId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!membership) {
      return NextResponse.json(
        { error: "Tidak memiliki akses ke grup keluarga ini." },
        { status: 403 }
      );
    }

    const storagePath = `${familyId}/${crypto.randomUUID()}.${ext}`;
    const bytes = new Uint8Array(await file.arrayBuffer());

    const admin = createAdminClient();
    const { error: uploadError } = await admin.storage
      .from("receipts")
      .upload(storagePath, bytes, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      metric("kanthong.receipt.uploaded", 1, { outcome: "error" });
      return NextResponse.json(
        { error: "Gagal mengunggah foto struk." },
        { status: 500 }
      );
    }

    metric("kanthong.receipt.uploaded", 1, { outcome: "success" });
    metric(
      "kanthong.receipt.upload_ms",
      Math.round(performance.now() - startedAt),
      { outcome: "success" }
    );

    return NextResponse.json({ path: storagePath });
  } catch {
    metric("kanthong.receipt.uploaded", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Terjadi kesalahan saat mengunggah foto." },
      { status: 500 }
    );
  }
}
