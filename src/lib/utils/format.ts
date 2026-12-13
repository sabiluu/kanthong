const WIB_TZ = "Asia/Jakarta";

export function formatRupiah(
  amount: number,
  options?: { showSign?: boolean; jenis?: "masuk" | "keluar" }
): string {
  const abs = Math.abs(Math.round(amount));
  const formatted = new Intl.NumberFormat("id-ID").format(abs);
  if (options?.jenis === "masuk") {
    return options.showSign ? `+Rp${formatted}` : `Rp${formatted}`;
  }
  if (options?.jenis === "keluar") {
    return options.showSign ? `-Rp${formatted}` : `Rp${formatted}`;
  }
  if (amount < 0) {
    return `-Rp${formatted}`;
  }
  return `Rp${formatted}`;
}

export function formatRupiahCompact(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 1_000_000_000) {
    return `${sign}Rp${(abs / 1_000_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp${(abs / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp${Math.round(abs / 1_000).toLocaleString("id-ID")} rb`;
  }
  return `${sign}Rp${abs}`;
}

export function parseDigitsToNominal(raw: string): number {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return 0;
  // Cap at 999 billion to avoid JS integer overflow
  return Math.min(Number.parseInt(digits, 10) || 0, 999_999_999_999);
}

export function getTodayWIB(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: WIB_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthWIB(): string {
  return getTodayWIB().slice(0, 7);
}

export function getMonthRange(ym: string): { start: string; end: string } {
  const [yStr, mStr] = ym.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const lastDay = new Date(y, m, 0).getDate();
  return {
    start: `${yStr}-${mStr}-01`,
    end: `${yStr}-${mStr}-${String(lastDay).padStart(2, "0")}`,
  };
}

export function getLastNMonths(currentYm: string, count: number): string[] {
  const [yStr, mStr] = currentYm.split("-");
  const baseYear = Number(yStr);
  const baseMonth = Number(mStr) - 1;
  const result: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(baseYear, baseMonth - i, 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    result.push(`${y}-${m}`);
  }
  return result;
}

export function formatBulanID(ym: string, short = false): string {
  const [yStr, mStr] = ym.split("-");
  const d = new Date(Number(yStr), Number(mStr) - 1, 1);
  return new Intl.DateTimeFormat("id-ID", {
    month: short ? "short" : "long",
    year: short ? undefined : "numeric",
  }).format(d);
}

export function formatTanggalID(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(y, m - 1, d));
}

export function formatTanggalRelatif(dateStr: string): string {
  const today = getTodayWIB();
  if (dateStr === today) return "Hari ini";

  const [ty, tm, td] = today.split("-").map(Number);
  const yesterdayDate = new Date(ty, tm - 1, td - 1);
  const yesterday = `${yesterdayDate.getFullYear()}-${String(
    yesterdayDate.getMonth() + 1
  ).padStart(2, "0")}-${String(yesterdayDate.getDate()).padStart(2, "0")}`;

  if (dateStr === yesterday) return "Kemarin";
  return formatTanggalID(dateStr);
}

export function formatWaktuID(isoString: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: WIB_TZ,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(isoString));
}
