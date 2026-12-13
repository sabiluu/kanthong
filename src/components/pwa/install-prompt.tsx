"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, Smartphone, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "kanthong_install_prompt_dismissed_at";
const DISMISS_DAYS = 14;

function subscribeNoop() {
  return () => {};
}

function getClientPlatformState(): "ios-safari" | "other" | "hidden" {
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone ===
      true;

  if (isStandalone) return "hidden";

  const dismissedAt = Number(window.localStorage.getItem(DISMISS_KEY) || "0");
  if (
    dismissedAt > 0 &&
    Date.now() - dismissedAt < DISMISS_DAYS * 24 * 60 * 60 * 1000
  ) {
    return "hidden";
  }

  const ua = window.navigator.userAgent;
  const isIos = /iPhone|iPad|iPod/i.test(ua);
  const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS/i.test(ua);
  return isIos && isSafari ? "ios-safari" : "other";
}

function getServerPlatformState(): "ios-safari" | "other" | "hidden" {
  return "hidden";
}

export function InstallPrompt() {
  const platformState = useSyncExternalStore(
    subscribeNoop,
    getClientPlatformState,
    getServerPlatformState
  );
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [userDismissed, setUserDismissed] = useState(false);

  useEffect(() => {
    if (platformState === "hidden") return;

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, [platformState]);

  const showIosHint = platformState === "ios-safari";

  if (
    userDismissed ||
    platformState === "hidden" ||
    (!deferredPrompt && !showIosHint)
  ) {
    return null;
  }

  function handleDismiss() {
    window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setUserDismissed(true);
  }

  async function handleInstall() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setUserDismissed(true);
    }
    setDeferredPrompt(null);
  }

  return (
    <div className="mb-3 flex items-start justify-between gap-3 rounded-2xl border border-[#BBF7D0] bg-[#DCFCE7]/55 p-3.5 text-xs text-[#166534]">
      <div className="flex items-start gap-2.5">
        <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
        <div>
          <p className="font-bold text-[#1C1917]">
            Pasang Kanthong di Layar Utama HP
          </p>
          {deferredPrompt ? (
            <p className="mt-0.5 text-[#166534]">
              Buka lebih cepat seperti aplikasi biasa &amp; tetap bisa mencatat
              saat sinyal lemah.
            </p>
          ) : (
            <p className="mt-0.5 text-[#166534]">
              Ketuk ikon <strong>Bagikan</strong> di Safari lalu pilih{" "}
              <strong>Tambahkan ke Layar Utama</strong>.
            </p>
          )}
          {deferredPrompt && (
            <button
              type="button"
              onClick={handleInstall}
              className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-3.5 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-[#166534]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Pasang Aplikasi</span>
            </button>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Tutup saran pasang aplikasi"
        className="rounded-lg p-1 text-[#166534] hover:bg-white/60"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
