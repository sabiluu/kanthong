"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  ReceiptText,
  Settings,
  Plus,
  ClipboardCheck,
  Camera,
  PiggyBank,
  BarChart3,
} from "lucide-react";
import { QuickEntrySheet } from "@/features/transactions/components/quick-entry-sheet";
import { ScanReceiptSheet } from "@/features/transactions/components/scan-receipt-sheet";
import {
  OfflineStatusBanner,
  OfflineSyncProvider,
} from "@/components/pwa/offline-sync-provider";
import { InstallPrompt } from "@/components/pwa/install-prompt";
import type { Category, Family, Profile } from "@/types/database";

interface AppShellProps {
  children: React.ReactNode;
  family: Family;
  profile: Profile;
  categories: Category[];
  usageCount: Record<string, number>;
}

export function AppShell({
  children,
  family,
  profile,
  categories,
  usageCount,
}: AppShellProps) {
  const pathname = usePathname();
  const [quickOpen, setQuickOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);

  return (
    <OfflineSyncProvider familyId={family.id}>
      <div className="min-h-dvh bg-[#FAFAF7] pb-24">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 border-b border-[#E7E5DF] bg-white/95 backdrop-blur-sm">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-4 py-3">
            <Link href="/" className="flex min-w-0 items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/kanthong-icon.png"
                alt="Logo Kanthong"
                className="h-10 w-10 shrink-0 rounded-2xl shadow-2xs"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold text-[#1C1917]">
                  {family.nama_keluarga}
                </p>
                <p className="truncate text-[11px] font-medium text-[#57534E]">
                  Halo, {profile.nama}
                </p>
              </div>
            </Link>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setScanOpen(true)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#FEF3C7] px-3 py-1.5 text-xs font-extrabold text-[#92400E] ring-1 ring-[#D97706]/40 transition hover:bg-[#FDE68A] active:scale-95"
              >
                <Camera className="h-4 w-4 text-[#D97706]" />
                <span className="hidden xs:inline sm:inline">Scan Nota</span>
              </button>

              <Link
                href="/transaksi"
                title="Semua Transaksi"
                aria-label="Semua Transaksi"
                className={`flex h-10 w-10 items-center justify-center rounded-full border transition ${
                  pathname.startsWith("/transaksi")
                    ? "border-[#15803D] bg-[#DCFCE7] text-[#15803D]"
                    : "border-[#E7E5DF] bg-[#FAFAF7] text-[#57534E] hover:text-[#1C1917]"
                }`}
              >
                <ReceiptText className="h-4 w-4" />
              </Link>

              <Link
                href="/pengaturan"
                title="Pengaturan Keluarga"
                aria-label="Pengaturan Keluarga"
                className={`flex h-10 w-10 items-center justify-center rounded-full border transition ${
                  pathname.startsWith("/pengaturan")
                    ? "border-[#15803D] bg-[#DCFCE7] text-[#15803D]"
                    : "border-[#E7E5DF] bg-[#FAFAF7] text-[#57534E] hover:text-[#1C1917]"
                }`}
              >
                <Settings className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="mx-auto max-w-2xl px-4 py-4">
          <InstallPrompt />
          <OfflineStatusBanner />
          {children}
        </main>

        {/* Bottom Navigation */}
        <nav
          aria-label="Navigasi utama"
          className="fixed right-0 bottom-0 left-0 z-40 border-t border-[#E7E5DF] bg-white/98 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
        >
          <div className="mx-auto flex max-w-2xl items-center justify-around px-1 py-2">
            <Link
              href="/"
              className={`flex min-w-14 flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 text-[11px] font-bold transition ${
                pathname === "/" ? "text-[#15803D]" : "text-[#57534E]"
              }`}
            >
              <Home className="h-5 w-5" />
              <span>Beranda</span>
            </Link>

            <Link
              href="/status"
              className={`flex min-w-14 flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 text-[11px] font-bold transition ${
                pathname.startsWith("/status")
                  ? "text-[#15803D]"
                  : "text-[#57534E]"
              }`}
            >
              <ClipboardCheck className="h-5 w-5" />
              <span>Status</span>
            </Link>

            {/* Tombol Besar "+ Catat" selalu ada di layar utama (PRD 6.2) */}
            <button
              type="button"
              onClick={() => setQuickOpen(true)}
              className="-mt-6 flex h-13 items-center justify-center gap-1.5 rounded-full bg-[#15803D] px-5 text-sm font-extrabold text-white shadow-lg shadow-[#15803D]/30 ring-4 ring-white transition hover:bg-[#166534] active:scale-95"
            >
              <Plus className="h-5 w-5 stroke-[2.75]" />
              <span>Catat</span>
            </button>

            <Link
              href="/anggaran"
              className={`flex min-w-14 flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 text-[11px] font-bold transition ${
                pathname.startsWith("/anggaran")
                  ? "text-[#15803D]"
                  : "text-[#57534E]"
              }`}
            >
              <PiggyBank className="h-5 w-5" />
              <span>Anggaran</span>
            </Link>

            <Link
              href="/laporan"
              className={`flex min-w-14 flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 text-[11px] font-bold transition ${
                pathname.startsWith("/laporan")
                  ? "text-[#15803D]"
                  : "text-[#57534E]"
              }`}
            >
              <BarChart3 className="h-5 w-5" />
              <span>Laporan</span>
            </Link>
          </div>
        </nav>

        {/* Quick Entry Sheet Modal */}
        {quickOpen && (
          <QuickEntrySheet
            open={quickOpen}
            onClose={() => setQuickOpen(false)}
            familyId={family.id}
            categories={categories}
            usageCount={usageCount}
          />
        )}

        {/* AI Scan Nota Modal */}
        {scanOpen && (
          <ScanReceiptSheet
            open={scanOpen}
            onClose={() => setScanOpen(false)}
            familyId={family.id}
            categories={categories}
          />
        )}
      </div>
    </OfflineSyncProvider>
  );
}
