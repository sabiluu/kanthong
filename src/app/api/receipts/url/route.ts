import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: NextRequest) {
  const transactionId = request.nextUrl.searchParams.get("transactionId");
  const familyId = request.nextUrl.searchParams.get("familyId");

  if (!transactionId || !familyId) {
    return NextResponse.json(
      { error: "Parameter transactionId dan familyId wajib diisi." },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Autentikasi diperlukan" }, { status: 401 });
  }

  // Baca lewat v_transactions sehingga aturan privasi transaksi Pribadi (PRD 6.8) terjaga
  const { data: tx, error } = await supabase
    .from("v_transactions")
    .select("foto_struk_path")
    .eq("id", transactionId)
    .eq("family_id", familyId)
    .maybeSingle();

  if (error || !tx || !tx.foto_struk_path) {
    return NextResponse.json(
      { error: "Foto struk tidak tersedia atau disembunyikan." },
      { status: 404 }
    );
  }

  const admin = createAdminClient();
  const { data: signed, error: signError } = await admin.storage
    .from("receipts")
    .createSignedUrl(tx.foto_struk_path as string, 300);

  if (signError || !signed) {
    return NextResponse.json(
      { error: "Gagal membuat tautan foto struk." },
      { status: 500 }
    );
  }

  return NextResponse.json({ url: signed.signedUrl });
}
