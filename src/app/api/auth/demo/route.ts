import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { metric } from "@vercel/functions";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getTodayWIB } from "@/lib/utils/format";

const DEMO_USERS = [
  { email: "demo.admin@kanthong.app", nama: "Ibu Sari (Demo)", role: "admin" as const },
  { email: "demo.ayah@kanthong.app", nama: "Pak Budi (Demo)", role: "anggota" as const },
  { email: "demo.raka@kanthong.app", nama: "Raka (Demo)", role: "anggota" as const },
];

const DEMO_INVITE_CODE = "DEMO2026";

function deriveDemoPassword(): string {
  const secret =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_JWT_SECRET ||
    "kanthong-demo-seed";
  return crypto
    .createHmac("sha256", secret)
    .update("kanthong-portfolio-demo-v1")
    .digest("base64url")
    .slice(0, 24);
}

function shiftDays(baseDateStr: string, offsetDays: number): string {
  const [y, m, d] = baseDateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d + offsetDays);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(
    dt.getDate()
  ).padStart(2, "0")}`;
}

function shiftMonthDate(baseDateStr: string, monthDelta: number, day = 12): string {
  const [y, m] = baseDateStr.split("-").map(Number);
  const dt = new Date(y, m - 1 + monthDelta, day);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(
    dt.getDate()
  ).padStart(2, "0")}`;
}

export async function POST() {
  try {
    const admin = createAdminClient();
    const demoPassword = deriveDemoPassword();

    // 1. Pastikan 3 akun demo tersedia
    const { data: userList } = await admin.auth.admin.listUsers({ perPage: 200 });
    const existingByEmail = new Map(
      (userList?.users ?? []).map((u) => [u.email?.toLowerCase() ?? "", u])
    );

    const userIds: string[] = [];

    for (const demoUser of DEMO_USERS) {
      const existing = existingByEmail.get(demoUser.email);
      let uid: string;

      if (existing) {
        uid = existing.id;
        // Sinkronkan sandi akun utama demo agar selalu dapat masuk lewat server
        if (demoUser.email === DEMO_USERS[0].email) {
          await admin.auth.admin.updateUserById(uid, {
            password: demoPassword,
            email_confirm: true,
          });
        }
      } else {
        const { data: created, error } = await admin.auth.admin.createUser({
          email: demoUser.email,
          password: demoPassword,
          email_confirm: true,
          user_metadata: { full_name: demoUser.nama },
        });
        if (error || !created.user) {
          throw new Error(error?.message ?? "Gagal menyiapkan akun demo.");
        }
        uid = created.user.id;
      }

      await admin.from("profiles").upsert(
        {
          id: uid,
          nama: demoUser.nama,
          email: demoUser.email,
        },
        { onConflict: "id" }
      );
      userIds.push(uid);
    }

    const [ibuId, ayahId, rakaId] = userIds;

    // 2. Pastikan grup keluarga demo & 22 kategori bawaan tersedia
    let { data: family } = await admin
      .from("families")
      .select("id")
      .eq("kode_undangan", DEMO_INVITE_CODE)
      .maybeSingle();

    if (!family) {
      const { data: insertedFam, error: famErr } = await admin
        .from("families")
        .insert({
          nama_keluarga: "Keluarga Budi Santoso (Demo)",
          kode_undangan: DEMO_INVITE_CODE,
          created_by: ibuId,
        })
        .select("id")
        .single();

      if (famErr || !insertedFam) {
        throw new Error(famErr?.message ?? "Gagal membuat keluarga demo.");
      }
      family = insertedFam;

      await admin.rpc("seed_default_categories", { p_family_id: family.id });
    }

    const familyId = family.id as string;

    // Pastikan semua anggota demo tergabung di keluarga demo
    await admin.from("family_members").upsert(
      [
        { family_id: familyId, user_id: ibuId, peran: "admin", wajib_catat: true },
        { family_id: familyId, user_id: ayahId, peran: "anggota", wajib_catat: true },
        { family_id: familyId, user_id: rakaId, peran: "anggota", wajib_catat: true },
      ],
      { onConflict: "family_id,user_id" }
    );

    // 3. Seed transaksi & check-in contoh jika keluarga demo masih kosong
    const { count: txCount } = await admin
      .from("transactions")
      .select("id", { count: "exact", head: true })
      .eq("family_id", familyId);

    if ((txCount ?? 0) === 0) {
      const { data: cats } = await admin
        .from("categories")
        .select("id, nama, jenis")
        .eq("family_id", familyId);

      const findCat = (nama: string, jenis: "masuk" | "keluar") =>
        cats?.find((c) => c.nama === nama && c.jenis === jenis)?.id ??
        cats?.find((c) => c.jenis === jenis)?.id;

      const today = getTodayWIB();
      const sampleTx = [
        // Bulan berjalan
        {
          user_id: ayahId,
          jenis: "masuk",
          nominal: 8_500_000,
          category_id: findCat("Gaji", "masuk"),
          tanggal: shiftDays(today, -9),
          catatan: "Gaji bulanan Pak Budi",
          pribadi: false,
          sumber_input: "manual",
        },
        {
          user_id: ibuId,
          jenis: "masuk",
          nominal: 2_750_000,
          category_id: findCat("Usaha/Dagang", "masuk"),
          tanggal: shiftDays(today, -6),
          catatan: "Pesanan katering kue basah",
          pribadi: false,
          sumber_input: "manual",
        },
        {
          user_id: ibuId,
          jenis: "keluar",
          nominal: 185_000,
          category_id: findCat("Belanja Dapur", "keluar"),
          tanggal: today,
          catatan: "Beras 5kg, minyak goreng, sayur pasar",
          pribadi: false,
          sumber_input: "scan",
        },
        {
          user_id: ayahId,
          jenis: "keluar",
          nominal: 350_000,
          category_id: findCat("Listrik", "keluar"),
          tanggal: shiftDays(today, -1),
          catatan: "Token listrik PLN bulan ini",
          pribadi: false,
          sumber_input: "manual",
        },
        {
          user_id: ayahId,
          jenis: "keluar",
          nominal: 150_000,
          category_id: findCat("Transport & Bensin", "keluar"),
          tanggal: shiftDays(today, -2),
          catatan: "Isi Pertamax SPBU",
          pribadi: false,
          sumber_input: "manual",
        },
        {
          user_id: ibuId,
          jenis: "keluar",
          nominal: 87_500,
          category_id: findCat("Rumah Tangga", "keluar"),
          tanggal: shiftDays(today, -2),
          catatan: "Indomaret — sabun, deterjen, tisu",
          pribadi: false,
          sumber_input: "scan",
        },
        {
          user_id: rakaId,
          jenis: "keluar",
          nominal: 45_000,
          category_id: findCat("Makan & Jajan", "keluar"),
          tanggal: shiftDays(today, -1),
          catatan: "Makan siang & es teh",
          pribadi: false,
          sumber_input: "manual",
        },
        {
          user_id: rakaId,
          jenis: "keluar",
          nominal: 120_000,
          category_id: findCat("Kesehatan", "keluar"),
          tanggal: shiftDays(today, -3),
          catatan: "Vitamin & obat pribadi",
          pribadi: true,
          sumber_input: "manual",
        },
        {
          user_id: ibuId,
          jenis: "keluar",
          nominal: 200_000,
          category_id: findCat("Arisan", "keluar"),
          tanggal: shiftDays(today, -4),
          catatan: "Arisan RT bulanan",
          pribadi: false,
          sumber_input: "manual",
        },
        {
          user_id: ayahId,
          jenis: "keluar",
          nominal: 325_000,
          category_id: findCat("Pulsa & Internet", "keluar"),
          tanggal: shiftDays(today, -5),
          catatan: "WiFi rumah & paket data",
          pribadi: false,
          sumber_input: "manual",
        },
        // 3 bulan sebelumnya untuk tren 6 bulan
        {
          user_id: ayahId,
          jenis: "masuk",
          nominal: 9_800_000,
          category_id: findCat("Gaji", "masuk"),
          tanggal: shiftMonthDate(today, -1, 5),
          catatan: "Pemasukan bulan lalu",
          pribadi: false,
          sumber_input: "manual",
        },
        {
          user_id: ibuId,
          jenis: "keluar",
          nominal: 6_150_000,
          category_id: findCat("Belanja Dapur", "keluar"),
          tanggal: shiftMonthDate(today, -1, 18),
          catatan: "Rekap kebutuhan bulanan",
          pribadi: false,
          sumber_input: "manual",
        },
        {
          user_id: ayahId,
          jenis: "masuk",
          nominal: 10_200_000,
          category_id: findCat("Gaji", "masuk"),
          tanggal: shiftMonthDate(today, -2, 5),
          catatan: "Pemasukan 2 bulan lalu",
          pribadi: false,
          sumber_input: "manual",
        },
        {
          user_id: ibuId,
          jenis: "keluar",
          nominal: 5_800_000,
          category_id: findCat("Rumah Tangga", "keluar"),
          tanggal: shiftMonthDate(today, -2, 16),
          catatan: "Rekap pengeluaran rumah tangga",
          pribadi: false,
          sumber_input: "manual",
        },
        {
          user_id: ayahId,
          jenis: "masuk",
          nominal: 9_400_000,
          category_id: findCat("Gaji", "masuk"),
          tanggal: shiftMonthDate(today, -3, 5),
          catatan: "Pemasukan 3 bulan lalu",
          pribadi: false,
          sumber_input: "manual",
        },
        {
          user_id: ibuId,
          jenis: "keluar",
          nominal: 5_450_000,
          category_id: findCat("Belanja Dapur", "keluar"),
          tanggal: shiftMonthDate(today, -3, 15),
          catatan: "Rekap belanja dapur & tagihan",
          pribadi: false,
          sumber_input: "manual",
        },
      ].filter((item) => Boolean(item.category_id));

      await admin.from("transactions").insert(
        sampleTx.map((tx) => ({
          family_id: familyId,
          user_id: tx.user_id,
          created_by: tx.user_id,
          jenis: tx.jenis,
          nominal: tx.nominal,
          category_id: tx.category_id,
          tanggal: tx.tanggal,
          catatan: tx.catatan,
          pribadi: tx.pribadi,
          sumber_input: tx.sumber_input,
        }))
      );

      // Seed check-in 7 hari terakhir agar halaman /status hidup
      const checkinRows = [
        { family_id: familyId, user_id: ibuId, tanggal: today, status: "ada_transaksi" },
        { family_id: familyId, user_id: ayahId, tanggal: today, status: "tidak_ada_pengeluaran" },
        { family_id: familyId, user_id: ibuId, tanggal: shiftDays(today, -1), status: "ada_transaksi" },
        { family_id: familyId, user_id: ayahId, tanggal: shiftDays(today, -1), status: "ada_transaksi" },
        { family_id: familyId, user_id: rakaId, tanggal: shiftDays(today, -1), status: "ada_transaksi" },
        { family_id: familyId, user_id: ibuId, tanggal: shiftDays(today, -2), status: "ada_transaksi" },
        { family_id: familyId, user_id: ayahId, tanggal: shiftDays(today, -2), status: "ada_transaksi" },
        { family_id: familyId, user_id: rakaId, tanggal: shiftDays(today, -2), status: "tidak_ada_pengeluaran" },
        { family_id: familyId, user_id: ibuId, tanggal: shiftDays(today, -3), status: "tidak_ada_pengeluaran" },
        { family_id: familyId, user_id: rakaId, tanggal: shiftDays(today, -3), status: "ada_transaksi" },
        { family_id: familyId, user_id: ibuId, tanggal: shiftDays(today, -4), status: "ada_transaksi" },
        { family_id: familyId, user_id: ayahId, tanggal: shiftDays(today, -4), status: "tidak_ada_pengeluaran" },
      ];

      await admin
        .from("daily_checkins")
        .upsert(checkinRows, { onConflict: "family_id,user_id,tanggal" });
    }

    // 4. Login langsung sebagai akun demo utama di cookie SSR
    const supabase = await createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: DEMO_USERS[0].email,
      password: demoPassword,
    });

    if (signInError) {
      throw new Error(signInError.message);
    }

    const cookieStore = await cookies();
    cookieStore.set("kanthong_family_id", familyId, {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 30,
    });

    metric("kanthong.auth.demo_login", 1, { outcome: "success" });
    return NextResponse.json({ ok: true });
  } catch (err) {
    metric("kanthong.auth.demo_login", 1, { outcome: "error" });
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal masuk ke akun demo. Silakan coba lagi.",
      },
      { status: 500 }
    );
  }
}
