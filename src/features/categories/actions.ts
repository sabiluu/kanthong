"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { categorySchema } from "@/lib/validators/schemas";
import type { ActionResult } from "@/features/family/actions";

export async function createCategoryAction(input: {
  familyId: string;
  nama: string;
  jenis: "masuk" | "keluar";
  ikon: string;
  warna: string;
}): Promise<ActionResult> {
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data kategori tidak valid.",
    };
  }

  const supabase = await createClient();
  const d = parsed.data;

  const { data: maxRow } = await supabase
    .from("categories")
    .select("urutan")
    .eq("family_id", d.familyId)
    .eq("jenis", d.jenis)
    .order("urutan", { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextUrutan = ((maxRow?.urutan as number | undefined) ?? 0) + 1;

  const { error } = await supabase.from("categories").insert({
    family_id: d.familyId,
    nama: d.nama,
    jenis: d.jenis,
    ikon: d.ikon,
    warna: d.warna,
    urutan: nextUrutan,
    aktif: true,
  });

  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: "Nama kategori sudah ada pada jenis ini." };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/");
  revalidatePath("/pengaturan");
  return { ok: true };
}

export async function updateCategoryAction(
  id: string,
  input: {
    familyId: string;
    nama: string;
    jenis: "masuk" | "keluar";
    ikon: string;
    warna: string;
    aktif?: boolean;
  }
): Promise<ActionResult> {
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data kategori tidak valid.",
    };
  }

  const supabase = await createClient();
  const d = parsed.data;

  const { error } = await supabase
    .from("categories")
    .update({
      nama: d.nama,
      ikon: d.ikon,
      warna: d.warna,
      aktif: d.aktif ?? true,
    })
    .eq("id", id)
    .eq("family_id", d.familyId);

  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: "Nama kategori sudah dipakai." };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/");
  revalidatePath("/pengaturan");
  return { ok: true };
}

export async function toggleCategoryActiveAction(
  id: string,
  familyId: string,
  aktif: boolean
): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("categories")
    .update({ aktif })
    .eq("id", id)
    .eq("family_id", familyId);

  if (error) return { ok: false, error: error.message };

  revalidatePath("/");
  revalidatePath("/pengaturan");
  return { ok: true };
}
