import type { RecurringFrequency } from "@/types/database";

export function formatFrequencyLabel(freq: RecurringFrequency): string {
  switch (freq) {
    case "harian":
      return "Harian";
    case "mingguan":
      return "Mingguan";
    case "bulanan":
      return "Bulanan";
    case "tahunan":
      return "Tahunan";
  }
}

export function advanceRecurringDate(
  dateStr: string,
  frekuensi: RecurringFrequency
): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;

  if (frekuensi === "harian") {
    const dt = new Date(y, m - 1, d + 1);
    return formatYmd(dt);
  }

  if (frekuensi === "mingguan") {
    const dt = new Date(y, m - 1, d + 7);
    return formatYmd(dt);
  }

  if (frekuensi === "bulanan") {
    const targetMonth = m; // 0-indexed next month = m
    const lastDayOfNextMonth = new Date(y, targetMonth + 1, 0).getDate();
    const clampedDay = Math.min(d, lastDayOfNextMonth);
    const dt = new Date(y, targetMonth, clampedDay);
    return formatYmd(dt);
  }

  // tahunan
  const lastDayOfSameMonthNextYear = new Date(y + 1, m, 0).getDate();
  const clampedDay = Math.min(d, lastDayOfSameMonthNextYear);
  const dt = new Date(y + 1, m - 1, clampedDay);
  return formatYmd(dt);
}

export function estimateMonthlyAmount(
  nominal: number,
  frekuensi: RecurringFrequency
): number {
  switch (frekuensi) {
    case "harian":
      return nominal * 30;
    case "mingguan":
      return nominal * 4;
    case "bulanan":
      return nominal;
    case "tahunan":
      return Math.round(nominal / 12);
  }
}

function formatYmd(dt: Date): string {
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(dt.getDate()).padStart(2, "0")}`;
}
