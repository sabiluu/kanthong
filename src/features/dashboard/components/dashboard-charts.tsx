"use client";

import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { formatRupiah, formatRupiahCompact } from "@/lib/utils/format";

export interface CategorySlice {
  id: string;
  nama: string;
  warna: string;
  total: number;
  percent: number;
}

export interface MemberSpend {
  userId: string;
  nama: string;
  total: number;
  percent: number;
}

export interface MonthlyTrendPoint {
  ym: string;
  label: string;
  masuk: number;
  keluar: number;
}

interface DashboardChartsProps {
  categorySlices: CategorySlice[];
  memberSpends: MemberSpend[];
  monthlyTrend: MonthlyTrendPoint[];
  scope: "keluarga" | "pribadi";
}

export function DashboardCharts({
  categorySlices,
  memberSpends,
  monthlyTrend,
  scope,
}: DashboardChartsProps) {
  return (
    <div className="space-y-4">
      {/* 1. Pengeluaran per Kategori */}
      <section className="rounded-3xl border border-[#E7E5DF] bg-white p-5 shadow-xs">
        <h2 className="text-base font-bold text-[#1C1917]">
          Pengeluaran per Kategori
        </h2>
        {categorySlices.length === 0 ? (
          <p className="mt-4 py-6 text-center text-sm text-[#57534E]">
            Belum ada pengeluaran di bulan ini.
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categorySlices}
                    dataKey="total"
                    nameKey="nama"
                    innerRadius={50}
                    outerRadius={78}
                    paddingAngle={2}
                  >
                    {categorySlices.map((slice) => (
                      <Cell key={slice.id} fill={slice.warna} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => formatRupiah(Number(value ?? 0))}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #E7E5DF",
                      fontSize: "12px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2.5">
              {categorySlices.slice(0, 5).map((slice) => (
                <div
                  key={slice.id}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: slice.warna }}
                    />
                    <span className="truncate font-semibold text-[#1C1917]">
                      {slice.nama}
                    </span>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="tabular-rupiah font-bold text-[#1C1917]">
                      {formatRupiahCompact(slice.total)}
                    </span>
                    <span className="ml-1.5 text-[#57534E]">
                      {slice.percent}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 2. Pengeluaran per Anggota (khusus mode Keluarga) */}
      {scope === "keluarga" && (
        <section className="rounded-3xl border border-[#E7E5DF] bg-white p-5 shadow-xs">
          <h2 className="text-base font-bold text-[#1C1917]">
            Pengeluaran per Anggota
          </h2>
          {memberSpends.length === 0 ? (
            <p className="mt-3 py-4 text-center text-sm text-[#57534E]">
              Belum ada data pengeluaran anggota di bulan ini.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {memberSpends.map((m) => (
                <div key={m.userId} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#1C1917]">{m.nama}</span>
                    <span className="tabular-rupiah font-semibold text-[#57534E]">
                      {formatRupiah(m.total)} ({m.percent}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F2F1EB]">
                    <div
                      className="h-full rounded-full bg-[#15803D] transition-all"
                      style={{ width: `${Math.max(m.percent, 3)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 3. Tren 6 Bulan Terakhir */}
      <section className="rounded-3xl border border-[#E7E5DF] bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#1C1917]">
            Tren 6 Bulan Terakhir
          </h2>
          <div className="flex items-center gap-3 text-[11px] font-semibold">
            <span className="inline-flex items-center gap-1 text-[#15803D]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#15803D]" />
              Masuk
            </span>
            <span className="inline-flex items-center gap-1 text-[#DC2626]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626]" />
              Keluar
            </span>
          </div>
        </div>

        <div className="mt-4 h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={monthlyTrend}
              margin={{ top: 4, right: 4, left: -16, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#F2F1EB" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: "#57534E" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v) =>
                  v === 0 ? "0" : formatRupiahCompact(Number(v)).replace("Rp", "")
                }
                tick={{ fontSize: 10, fill: "#57534E" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                formatter={(value, name) => [
                  formatRupiah(Number(value ?? 0)),
                  name === "masuk" ? "Pemasukan" : "Pengeluaran",
                ]}
                contentStyle={{
                  borderRadius: "12px",
                  border: "1px solid #E7E5DF",
                  fontSize: "12px",
                }}
              />
              <Bar dataKey="masuk" fill="#15803D" radius={[6, 6, 0, 0]} maxBarSize={20} />
              <Bar dataKey="keluar" fill="#DC2626" radius={[6, 6, 0, 0]} maxBarSize={20} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
