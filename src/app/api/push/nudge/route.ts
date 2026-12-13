import { NextResponse } from "next/server";
import { z } from "zod";
import { metric } from "@vercel/functions";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPushToUser } from "@/lib/push/web-push";
import { getTodayWIB } from "@/lib/utils/format";

const nudgeSchema = z.object({
  familyId: z.string().uuid(),
  targetUserId: z.string().uuid(),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Autentikasi diperlukan" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = nudgeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Parameter pengingat tidak valid." },
      { status: 400 }
    );
  }

  const { familyId, targetUserId } = parsed.data;

  // Pastikan pengirim adalah Admin keluarga & target adalah anggota keluarga tersebut
  const [adminCheck, targetCheck, senderProfile, familyRes] = await Promise.all([
    supabase
      .from("family_members")
      .select("peran")
      .eq("family_id", familyId)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("family_members")
      .select("id")
      .eq("family_id", familyId)
      .eq("user_id", targetUserId)
      .maybeSingle(),
    supabase.from("profiles").select("nama").eq("id", user.id).maybeSingle(),
    supabase
      .from("families")
      .select("nama_keluarga")
      .eq("id", familyId)
      .maybeSingle(),
  ]);

  if (adminCheck.data?.peran !== "admin") {
    return NextResponse.json(
      { error: "Hanya Admin keluarga yang bisa mengirim pengingat." },
      { status: 403 }
    );
  }

  if (!targetCheck.data) {
    return NextResponse.json(
      { error: "Anggota tidak ditemukan dalam grup keluarga ini." },
      { status: 404 }
    );
  }

  const senderName = (senderProfile.data?.nama as string | undefined) || "Admin";
  const familyName =
    (familyRes.data?.nama_keluarga as string | undefined) || "Keluarga";

  const pushResult = await sendPushToUser(targetUserId, {
    title: `Pengingat dari ${senderName} · Kanthong`,
    body: `Yuk catat transaksi hari ini untuk ${familyName}, atau ketuk "Tidak ada pengeluaran".`,
    url: "/status",
    tag: `nudge-${familyId}-${getTodayWIB()}`,
  });

  if (pushResult.sentCount > 0) {
    const admin = createAdminClient();
    await admin.from("reminder_deliveries").insert({
      family_id: familyId,
      user_id: targetUserId,
      tanggal: getTodayWIB(),
      source: "admin_nudge",
      sent_by: user.id,
    });
  }

  metric("kanthong.reminder.nudge", 1, {
    outcome:
      pushResult.sentCount > 0
        ? "sent"
        : pushResult.noSubscription
          ? "no_subscription"
          : "failed",
  });

  return NextResponse.json(pushResult);
}
