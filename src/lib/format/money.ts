// Bangladesh money formatting: ৳ with Lakh/Crore grouping (e.g. ৳ 3,50,000).
// Accepts string/number so Prisma Decimal values can be passed via .toString().
export function formatBDT(value: string | number): string {
  const n = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(n)) return "—";
  return `৳ ${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(n)}`;
}

// Compact form for dashboard cards: ৳32L, ৳1.2Cr.
export function formatBDTCompact(value: string | number): string {
  const n = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(n)) return "—";
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  const trim = (x: number) => (Math.round(x * 10) / 10).toString();
  if (abs >= 1_00_00_000) return `${sign}৳${trim(abs / 1_00_00_000)}Cr`;
  if (abs >= 1_00_000) return `${sign}৳${trim(abs / 1_00_000)}L`;
  if (abs >= 1_000) return `${sign}৳${trim(abs / 1_000)}K`;
  return `${sign}৳${abs}`;
}
