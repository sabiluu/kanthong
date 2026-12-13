import { cache } from "react";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import type { Category, Family, FamilyMember, Profile } from "@/types/database";

export interface ActiveFamilyContext {
  userId: string;
  email: string | null;
  profile: Profile;
  family: Family | null;
  membership: FamilyMember | null;
  allFamilies: Array<{ family: Family; membership: FamilyMember }>;
}

export const getActiveFamilyContext = cache(
  async (): Promise<ActiveFamilyContext | null> => {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return null;

    const cookieStore = await cookies();
    const preferredFamilyId = cookieStore.get("kanthong_family_id")?.value;

    const [profileRes, membershipsRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase
        .from("family_members")
        .select("*, families(*)")
        .eq("user_id", user.id)
        .order("joined_at", { ascending: true }),
    ]);

    let profile = profileRes.data as Profile | null;

    if (!profile) {
      const fallbackName =
        (user.user_metadata?.full_name as string | undefined) ||
        (user.user_metadata?.name as string | undefined) ||
        user.email?.split("@")[0] ||
        "Anggota";

      const { data: created } = await supabase
        .from("profiles")
        .upsert(
          {
            id: user.id,
            nama: fallbackName,
            email: user.email ?? null,
            avatar_url: (user.user_metadata?.avatar_url as string | undefined) ?? null,
          },
          { onConflict: "id" }
        )
        .select("*")
        .single();

      profile = created as Profile;
    }

    const rawRows = (membershipsRes.data ?? []) as Array<
      FamilyMember & { families: Family | null }
    >;

    const allFamilies = rawRows
      .filter((row) => row.families !== null)
      .map((row) => {
        const { families, ...membership } = row;
        return {
          family: families as Family,
          membership,
        };
      });

    const selected =
      allFamilies.find((item) => item.family.id === preferredFamilyId) ??
      allFamilies[0] ??
      null;

    return {
      userId: user.id,
      email: user.email ?? null,
      profile,
      family: selected?.family ?? null,
      membership: selected?.membership ?? null,
      allFamilies,
    };
  }
);

export const getFamilyResources = cache(
  async (familyId: string, userId: string) => {
    const supabase = await createClient();
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const cutoff = thirtyDaysAgo.toISOString().slice(0, 10);

    const [membersRes, categoriesRes, recentUserTxRes] = await Promise.all([
      supabase
        .from("family_members")
        .select("*, profile:profiles(*)")
        .eq("family_id", familyId)
        .order("joined_at", { ascending: true }),
      supabase
        .from("categories")
        .select("*")
        .eq("family_id", familyId)
        .order("urutan", { ascending: true })
        .order("nama", { ascending: true }),
      supabase
        .from("v_transactions")
        .select("category_id")
        .eq("family_id", familyId)
        .eq("user_id", userId)
        .gte("tanggal", cutoff)
        .limit(200),
    ]);

    const members = (membersRes.data ?? []) as FamilyMember[];
    const categories = (categoriesRes.data ?? []) as Category[];

    // Hitung frekuensi pemakaian kategori 30 hari terakhir (PRD 6.2)
    const usageCount: Record<string, number> = {};
    for (const row of recentUserTxRes.data ?? []) {
      const cid = row.category_id as string;
      usageCount[cid] = (usageCount[cid] ?? 0) + 1;
    }

    return { members, categories, usageCount };
  }
);
