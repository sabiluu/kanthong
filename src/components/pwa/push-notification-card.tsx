"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Bell, BellOff, BellRing, Loader2, AlertCircle } from "lucide-react";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function subscribeNoop() {
  return () => {};
}

function getPushSupportSnapshot(): boolean {
  return (
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

function getServerPushSupportSnapshot(): boolean {
  return false;
}

interface PushNotificationCardProps {
  reminderTimeLabel: string;
}

export function PushNotificationCard({
  reminderTimeLabel,
}: PushNotificationCardProps) {
  const supported = useSyncExternalStore(
    subscribeNoop,
    getPushSupportSnapshot,
    getServerPushSupportSnapshot
  );
  const [permissionOverride, setPermissionOverride] =
    useState<NotificationPermission | null>(null);
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const permission: NotificationPermission =
    permissionOverride ??
    (supported && typeof Notification !== "undefined"
      ? Notification.permission
      : "default");

  useEffect(() => {
    if (!supported) return;
    let active = true;
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        if (active) setSubscribed(Boolean(sub));
      })
      .catch(() => {
        // Ignore
      });
    return () => {
      active = false;
    };
  }, [supported]);

  async function handleEnable() {
    setError(null);
    const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!vapidPublicKey) {
      setError("Kunci notifikasi server (VAPID) belum dikonfigurasi.");
      return;
    }

    setLoading(true);
    try {
      const perm = await Notification.requestPermission();
      setPermissionOverride(perm);
      if (perm !== "granted") {
        setError(
          "Izin notifikasi ditolak di browser. Aktifkan izin notifikasi di pengaturan browser HP Anda."
        );
        return;
      }

      const registration = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;

      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        });
      }

      const json = subscription.toJSON();
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: json.endpoint,
          keys: json.keys,
        }),
      });

      if (!res.ok) {
        throw new Error("Gagal menyimpan langganan notifikasi.");
      }

      setSubscribed(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal mengaktifkan notifikasi."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleDisable() {
    setError(null);
    setLoading(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setSubscribed(false);
    } catch {
      setError("Gagal menonaktifkan notifikasi.");
    } finally {
      setLoading(false);
    }
  }

  if (!supported) {
    return (
      <div className="rounded-2xl border border-[#E7E5DF] bg-white p-4 text-xs text-[#57534E]">
        <p className="font-bold text-[#1C1917]">Notifikasi Pengingat Harian</p>
        <p className="mt-1 leading-relaxed">
          Browser ini belum mendukung Web Push. Jika memakai iPhone, pasang
          Kanthong ke Layar Utama (<em>Bagikan → Tambahkan ke Layar Utama</em>)
          terlebih dahulu untuk menerima notifikasi.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#E7E5DF] bg-white p-4 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
              subscribed
                ? "bg-[#DCFCE7] text-[#15803D]"
                : "bg-[#FEF3C7] text-[#D97706]"
            }`}
          >
            {subscribed ? (
              <BellRing className="h-5 w-5" />
            ) : (
              <Bell className="h-5 w-5" />
            )}
          </div>
          <div>
            <p className="text-sm font-bold text-[#1C1917]">
              {subscribed
                ? "Pengingat Harian Aktif"
                : "Aktifkan Pengingat Harian"}
            </p>
            <p className="text-xs text-[#57534E]">
              {subscribed
                ? `Notifikasi otomatis pukul ${reminderTimeLabel} bila Anda belum mencatat.`
                : `Terima notifikasi pukul ${reminderTimeLabel} agar tidak lupa mencatat.`}
            </p>
          </div>
        </div>

        {subscribed ? (
          <button
            type="button"
            onClick={handleDisable}
            disabled={loading}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#E7E5DF] bg-[#FAFAF7] px-3.5 text-xs font-bold text-[#57534E] hover:bg-[#F2F1EB]"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <BellOff className="h-3.5 w-3.5" />
            )}
            <span>Matikan</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleEnable}
            disabled={loading || permission === "denied"}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#15803D] px-4 text-xs font-bold text-white shadow-2xs hover:bg-[#166534] disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Bell className="h-3.5 w-3.5" />
            )}
            <span>Aktifkan</span>
          </button>
        )}
      </div>

      {error && (
        <div className="mt-3 flex items-center gap-2 rounded-xl bg-[#FEE2E2] px-3 py-2 text-xs text-[#991B1B]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
