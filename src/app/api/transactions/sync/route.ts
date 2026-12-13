import { NextResponse, after } from "next/server";
import { metric } from "@vercel/functions";
import { createClient } from "@/lib/supabase/server";
import { checkAndNotifyBudgetThreshold } from "@/lib/push/budget-alerts";
import { transactionSchema } from "@/lib/validators/schemas";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Autentikasi diperlukan" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = transactionSchema.safeParse(body);

  if (!parsed.success || !parsed.data.clientMutationId) {
    return NextResponse.json(
      {
        error:
          parsed.success
            ? "clientMutationId wajib diisi untuk sinkronisasi offline."
            : parsed.error.issues[0]?.message ?? "Payload tidak valid.",
      },
      { status: 400 }
    );
  }

  const d = parsed.data;

  // Idempotent upsert berdasarkan client_mutation_id (anti duplikasi saat sinyal tidak stabil)
  const { error } = await supabase.from("transactions").upsert(
    {
      client_mutation_id: d.clientMutationId,
      family_id: d.familyId,
      user_id: user.id,
      created_by: user.id,
      jenis: d.jenis,
      nominal: d.nominal,
      category_id: d.categoryId,
      tanggal: d.tanggal,
      catatan: d.catatan || null,
      foto_struk_path: d.fotoStrukPath || null,
      pribadi: d.pribadi,
      sumber_input: "manual",
    },
    { onConflict: "client_mutation_id", ignoreDuplicates: true }
  );

  if (error) {
    metric("kanthong.offline.synced", 1, { outcome: "error" });
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (d.jenis === "keluar") {
    after(() =>
      checkAndNotifyBudgetThreshold(d.familyId, d.categoryId, d.tanggal)
    );
  }

  metric("kanthong.offline.synced", 1, { outcome: "success" });
  return NextResponse.json({ ok: true });
}
