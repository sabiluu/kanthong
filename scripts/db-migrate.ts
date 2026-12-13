import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { Client } from "pg";
import { createClient } from "@supabase/supabase-js";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

async function runMigrations() {
  const connectionString =
    process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL;

  if (!connectionString) {
    throw new Error(
      "POSTGRES_URL_NON_POOLING atau POSTGRES_URL tidak ditemukan di .env.local"
    );
  }

  // Strip sslmode query param if present and configure ssl explicitly for Supabase
  const cleanUrl = connectionString.replace(/([?&])sslmode=[^&]*&?/i, "$1").replace(/[?&]$/, "");

  const client = new Client({
    connectionString: cleanUrl,
    ssl: { rejectUnauthorized: false },
  });

  await client.connect();
  console.log("Terhubung ke Supabase PostgreSQL...");

  try {
    const migrationsDir = path.resolve(process.cwd(), "supabase/migrations");
    const files = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith(".sql"))
      .sort();

    for (const file of files) {
      const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
      console.log(`Menjalankan migrasi: ${file}...`);
      await client.query(sql);
      console.log(`Selesai: ${file}`);
    }
  } finally {
    await client.end();
  }

  // Ensure private `receipts` bucket exists in Supabase Storage
  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;

  if (supabaseUrl && serviceKey) {
    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: buckets, error: listError } = await supabase.storage.listBuckets();
    if (listError) {
      throw new Error(`Gagal memeriksa storage bucket: ${listError.message}`);
    }

    const exists = buckets?.some((b) => b.id === "receipts");
    if (!exists) {
      const { error: createError } = await supabase.storage.createBucket(
        "receipts",
        {
          public: false,
          fileSizeLimit: 5 * 1024 * 1024, // 5 MB
          allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
        }
      );
      if (createError) {
        throw new Error(`Gagal membuat bucket receipts: ${createError.message}`);
      }
      console.log("Private bucket Storage 'receipts' berhasil dibuat.");
    } else {
      console.log("Private bucket Storage 'receipts' sudah tersedia.");
    }
  }

  console.log("Semua migrasi & setup storage Kanthong berhasil!");
}

runMigrations().catch((err) => {
  console.error("Migrasi gagal:", err);
  process.exit(1);
});
