"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { metric } from "@vercel/functions";
import { createClient } from "@/lib/supabase/server";
import {
  createFamilySchema,
  joinFamilySchema,
  updateProfileSchema,
} from "@/lib/validators/schemas";

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

export async function createFamilyAction(
  namaKeluarga: string
): Promise<ActionResult<{ familyId: string }>> {
  const startedAt = performance.now();
  const parsed = createFamilySchema.safeParse({ namaKeluarga });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Nama keluarga tidak valid",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Silakan masuk terlebih dahulu." };

  const { data, error } = await supabase.rpc("create_family_with_defaults", {
    p_nama_keluarga: parsed.data.namaKeluarga,
  });

  if (error || !data) {
    metric("kanthong.family.created", 1, { outcome: "error" });
    return {
      ok: false,
      error: error?.message ?? "Gagal membuat grup keluarga.",
    };
  }

  const familyId = (data as { id: string }).id;
  const cookieStore = await cookies();
  cookieStore.set("kanthong_family_id", familyId, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
  });

  metric("kanthong.family.created", 1, { outcome: "success" });
  metric("kanthong.family.create_ms", Math.round(performance.now() - startedAt), {
    outcome: "success",
  });

  revalidatePath("/");
  return { ok: true, data: { familyId } };
}

export async function joinFamilyAction(
  kodeUndangan: string
): Promise<ActionResult<{ familyId: string }>> {
  const parsed = joinFamilySchema.safeParse({ kodeUndangan });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Kode undangan tidak valid",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Silakan masuk terlebih dahulu." };

  const { data: familyId, error } = await supabase.rpc("join_family_by_code", {
    invite_code: parsed.data.kodeUndangan.toUpperCase(),
  });

  if (error || !familyId) {
    metric("kanthong.family.joined", 1, { outcome: "error" });
    return {
      ok: false,
      error: error?.message ?? "Kode undangan tidak ditemukan.",
    };
  }

  const cookieStore = await cookies();
  cookieStore.set("kanthong_family_id", String(familyId), {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
  });

  metric("kanthong.family.joined", 1, { outcome: "success" });
  revalidatePath("/");
  return { ok: true, data: { familyId: String(familyId) } };
}

export async function switchFamilyAction(familyId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sesi berakhir." };

  const { data: member } = await supabase
    .from("family_members")
    .select("id")
    .eq("family_id", familyId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!member) return { ok: false, error: "Anda bukan anggota keluarga tersebut." };

  const cookieStore = await cookies();
  cookieStore.set("kanthong_family_id", familyId, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
  });

  revalidatePath("/");
  return { ok: true };
}

export async function updateFamilyNameAction(
  familyId: string,
  namaKeluarga: string
): Promise<ActionResult> {
  const parsed = createFamilySchema.safeParse({ namaKeluarga });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Nama tidak valid",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("families")
    .update({ nama_keluarga: parsed.data.namaKeluarga })
    .eq("id", familyId);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/");
  revalidatePath("/pengaturan");
  return { ok: true };
}

export async function updateFamilyReminderSettingsAction(input: {
  familyId: string;
  reminderTime: string;
  timezone: string;
  dailyScanLimit?: number;
}): Promise<ActionResult> {
  if (!/^\d{2}:\d{2}(:\d{2})?$/.test(input.reminderTime)) {
    return { ok: false, error: "Format jam pengingat tidak valid (HH:MM)." };
  }

  const allowedTz = ["Asia/Jakarta", "Asia/Makassar", "Asia/Jayapura"];
  const tz = allowedTz.includes(input.timezone)
    ? input.timezone
    : "Asia/Jakarta";

  const supabase = await createClient();
  const payload: Record<string, unknown> = {
    reminder_time:
      input.reminderTime.length === 5
        ? `${input.reminderTime}:00`
        : input.reminderTime,
    timezone: tz,
  };

  if (
    typeof input.dailyScanLimit === "number" &&
    Number.isInteger(input.dailyScanLimit) &&
    input.dailyScanLimit >= 1 &&
    input.dailyScanLimit <= 200
  ) {
    payload.daily_scan_limit = input.dailyScanLimit;
  }

  const { error } = await supabase
    .from("families")
    .update(payload)
    .eq("id", input.familyId);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/status");
  revalidatePath("/pengaturan");
  return { ok: true };
}

export async function regenerateInviteCodeAction(
  familyId: string
): Promise<ActionResult<{ kodeUndangan: string }>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("regenerate_invite_code", {
    p_family_id: familyId,
  });

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Gagal membuat ulang kode." };
  }

  revalidatePath("/pengaturan");
  return { ok: true, data: { kodeUndangan: String(data) } };
}

export async function updateMemberSettingsAction(
  familyId: string,
  memberId: string,
  updates: { peran?: "admin" | "anggota"; wajib_catat?: boolean }
): Promise<ActionResult> {
  const supabase = await createClient();

  if (updates.peran === "anggota") {
    const { data: admins } = await supabase
      .from("family_members")
      .select("id")
      .eq("family_id", familyId)
      .eq("peran", "admin");

    if ((admins?.length ?? 0) <= 1 && admins?.[0]?.id === memberId) {
      return {
        ok: false,
        error: "Minimal harus ada satu Admin di dalam grup keluarga.",
      };
    }
  }

  const { error } = await supabase
    .from("family_members")
    .update(updates)
    .eq("id", memberId)
    .eq("family_id", familyId);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/pengaturan");
  revalidatePath("/");
  return { ok: true };
}

export async function removeMemberAction(
  familyId: string,
  memberId: string
): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: admins } = await supabase
    .from("family_members")
    .select("id")
    .eq("family_id", familyId)
    .eq("peran", "admin");

  if ((admins?.length ?? 0) <= 1 && admins?.[0]?.id === memberId) {
    return {
      ok: false,
      error: "Admin terakhir tidak bisa dikeluarkan dari grup.",
    };
  }

  const { error } = await supabase
    .from("family_members")
    .delete()
    .eq("id", memberId)
    .eq("family_id", familyId);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/pengaturan");
  return { ok: true };
}

export async function updateProfileAction(input: {
  nama: string;
  noHp?: string | null;
}): Promise<ActionResult> {
  const parsed = updateProfileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data profil tidak valid",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sesi berakhir." };

  const { error } = await supabase
    .from("profiles")
    .update({
      nama: parsed.data.nama,
      no_hp: parsed.data.noHp || null,
    })
    .eq("id", user.id);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/");
  revalidatePath("/pengaturan");
  return { ok: true };
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const cookieStore = await cookies();
  cookieStore.delete("kanthong_family_id");
  redirect("/login");
}
