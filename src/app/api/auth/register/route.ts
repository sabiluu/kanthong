import { NextResponse } from "next/server";
import { z } from "zod";
import { metric } from "@vercel/functions";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const registerSchema = z.object({
  nama: z
    .string()
    .trim()
    .min(2, "Nama panggilan minimal 2 karakter.")
    .max(60, "Nama panggilan maksimal 60 karakter."),
  email: z.string().trim().toLowerCase().email("Format email tidak valid."),
  password: z
    .string()
    .min(6, "Kata sandi minimal 6 karakter.")
    .max(72, "Kata sandi maksimal 72 karakter."),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data pendaftaran tidak valid." },
      { status: 400 }
    );
  }

  const { nama, email, password } = parsed.data;

  try {
    const admin = createAdminClient();
    const { data: created, error: createError } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: nama },
      });

    if (createError || !created.user) {
      const msg = createError?.message ?? "";
      const isDuplicate = /already been registered|already exists|duplicate/i.test(
        msg
      );
      metric("kanthong.auth.registered", 1, {
        outcome: isDuplicate ? "duplicate" : "error",
      });
      return NextResponse.json(
        {
          error: isDuplicate
            ? "Email ini sudah terdaftar. Silakan masuk menggunakan kata sandi Anda."
            : "Gagal membuat akun baru. Silakan coba lagi.",
        },
        { status: isDuplicate ? 409 : 500 }
      );
    }

    // Pastikan profil langsung tersimpan dengan nama panggilan pengguna
    await admin.from("profiles").upsert(
      {
        id: created.user.id,
        nama,
        email,
      },
      { onConflict: "id" }
    );

    // Langsung buat sesi login di cookie SSR
    const supabase = await createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (signInError) {
      metric("kanthong.auth.registered", 1, { outcome: "created_no_session" });
      return NextResponse.json(
        { error: "Akun berhasil dibuat. Silakan masuk dengan email dan sandi Anda." },
        { status: 201 }
      );
    }

    metric("kanthong.auth.registered", 1, { outcome: "success" });
    return NextResponse.json({ ok: true });
  } catch {
    metric("kanthong.auth.registered", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Terjadi kesalahan server saat mendaftar." },
      { status: 500 }
    );
  }
}
