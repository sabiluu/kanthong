import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import { NextResponse, type NextRequest } from "next/server";
import { metric } from "@vercel/functions";
import { getActiveFamilyContext } from "@/features/family/queries";
import { getMonthlyReportData } from "@/features/reports/queries";
import {
  formatBulanID,
  formatRupiah,
  formatRupiahCompact,
  getCurrentMonthWIB,
} from "@/lib/utils/format";

export async function GET(request: NextRequest) {
  const ctx = await getActiveFamilyContext();
  if (!ctx || !ctx.family) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  const rawBulan = request.nextUrl.searchParams.get("bulan");
  const bulan =
    rawBulan && /^\d{4}-\d{2}$/.test(rawBulan) ? rawBulan : getCurrentMonthWIB();

  const report = await getMonthlyReportData(ctx.family.id, bulan);
  if (!report) {
    return NextResponse.json(
      { error: "Data laporan tidak ditemukan." },
      { status: 404 }
    );
  }

  let iconDataUri: string | null = null;
  try {
    const iconBytes = fs.readFileSync(
      path.join(process.cwd(), "public/brand/kanthong-icon.png")
    );
    iconDataUri = `data:image/png;base64,${iconBytes.toString("base64")}`;
  } catch {
    iconDataUri = null;
  }

  const topCategories = report.expenseByCategory.slice(0, 5);
  const deltaBanner =
    report.keluarDeltaPct !== null
      ? report.keluarDelta <= 0
        ? `${Math.abs(report.keluarDeltaPct)}% lebih hemat dari ${formatBulanID(report.prevMonth)}`
        : `Naik ${report.keluarDeltaPct}% dibanding ${formatBulanID(report.prevMonth)}`
      : `${report.txCount} transaksi tercatat bulan ini`;

  metric("kanthong.report.exported", 1, { format: "wa_card" });

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: "#FAFAF7",
          color: "#1C1917",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top Brand Banner */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            background: "#104C2E",
            color: "#FFFFFF",
            padding: "44px 52px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            {iconDataUri && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={iconDataUri}
                alt="Kanthong"
                width={76}
                height={76}
                style={{ borderRadius: 20 }}
              />
            )}
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: 22, color: "#BBF7D0", fontWeight: 600 }}>
                Ringkasan Keuangan Keluarga
              </span>
              <span style={{ fontSize: 40, fontWeight: 800, marginTop: 4 }}>
                {report.familyName}
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              background: "rgba(255,255,255,0.14)",
              padding: "14px 26px",
              borderRadius: 999,
              fontSize: 24,
              fontWeight: 700,
            }}
          >
            {formatBulanID(report.month)}
          </div>
        </div>

        {/* Main Body */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            padding: "40px 52px",
            gap: 28,
            flex: 1,
          }}
        >
          {/* Hero Saldo Card */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              background: "#FFFFFF",
              border: "2px solid #E7E5DF",
              borderRadius: 32,
              padding: "36px 40px",
            }}
          >
            <span style={{ fontSize: 24, color: "#57534E", fontWeight: 600 }}>
              Sisa Saldo Bulan Ini
            </span>
            <span
              style={{
                fontSize: 64,
                fontWeight: 800,
                marginTop: 8,
                color: report.saldo < 0 ? "#DC2626" : "#104C2E",
              }}
            >
              {formatRupiah(report.saldo)}
            </span>

            <div
              style={{
                display: "flex",
                gap: 20,
                marginTop: 28,
              }}
            >
              <div
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  background: "#DCFCE7",
                  borderRadius: 22,
                  padding: "22px 26px",
                }}
              >
                <span style={{ fontSize: 20, color: "#166534", fontWeight: 600 }}>
                  Total Pemasukan
                </span>
                <span
                  style={{
                    fontSize: 34,
                    fontWeight: 800,
                    color: "#15803D",
                    marginTop: 6,
                  }}
                >
                  {formatRupiah(report.totalMasuk)}
                </span>
              </div>

              <div
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  background: "#FEE2E2",
                  borderRadius: 22,
                  padding: "22px 26px",
                }}
              >
                <span style={{ fontSize: 20, color: "#991B1B", fontWeight: 600 }}>
                  Total Pengeluaran
                </span>
                <span
                  style={{
                    fontSize: 34,
                    fontWeight: 800,
                    color: "#DC2626",
                    marginTop: 6,
                  }}
                >
                  {formatRupiah(report.totalKeluar)}
                </span>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                marginTop: 22,
                background:
                  report.keluarDelta <= 0 ? "#ECFDF5" : "#FEF3C7",
                color: report.keluarDelta <= 0 ? "#065F46" : "#92400E",
                borderRadius: 16,
                padding: "14px 22px",
                fontSize: 22,
                fontWeight: 700,
              }}
            >
              {deltaBanner}
            </div>
          </div>

          {/* Top 5 Kategori Pengeluaran */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              background: "#FFFFFF",
              border: "2px solid #E7E5DF",
              borderRadius: 32,
              padding: "32px 40px",
              gap: 18,
              flex: 1,
            }}
          >
            <span style={{ fontSize: 26, fontWeight: 800, color: "#1C1917" }}>
              Pengeluaran Terbesar
            </span>

            {topCategories.length === 0 ? (
              <span style={{ fontSize: 22, color: "#57534E" }}>
                Belum ada pengeluaran tercatat di bulan ini.
              </span>
            ) : (
              topCategories.map((cat) => (
                <div
                  key={cat.id}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: 22,
                    }}
                  >
                    <span style={{ fontWeight: 700 }}>{cat.nama}</span>
                    <span style={{ fontWeight: 700, color: "#57534E" }}>
                      {formatRupiahCompact(cat.total)} ({cat.percent}%)
                    </span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      height: 16,
                      width: "100%",
                      background: "#F2F1EB",
                      borderRadius: 999,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.max(cat.percent, 4)}%`,
                        height: "100%",
                        background: cat.warna || "#15803D",
                        borderRadius: 999,
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "24px 52px 36px",
            color: "#57534E",
            fontSize: 20,
            fontWeight: 600,
          }}
        >
          <span>Kanthong — Satu catatan uang untuk seluruh keluarga</span>
          <span style={{ color: "#104C2E", fontWeight: 800 }}>
            kanthong.vercel.app
          </span>
        </div>
      </div>
    ),
    {
      width: 1080,
      height: 1350,
    }
  );
}
