import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { ServiceWorkerRegister } from "@/components/pwa/service-worker-register";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Kanthong – Satu Catatan Uang untuk Seluruh Keluarga",
    template: "%s · Kanthong",
  },
  description:
    "Aplikasi keuangan keluarga untuk mencatat pemasukan dan pengeluaran setiap anggota di satu tempat.",
  applicationName: "Kanthong",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Kanthong",
  },
};

export const viewport: Viewport = {
  themeColor: "#15803D",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={plusJakartaSans.variable}>
      <body className="antialiased bg-[#FAFAF7] text-[#1C1917] selection:bg-[#DCFCE7] selection:text-[#15803D]">
        <ServiceWorkerRegister />
        {children}
      </body>
    </html>
  );
}
