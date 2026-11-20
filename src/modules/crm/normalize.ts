import { normalizeBdPhone } from "@/lib/format/phone";

export function normalizeCompanyName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(ltd|limited|inc|llc|pvt|private|corp|corporation|co)\b\.?/g, "")
    .replace(/[^a-z0-9\u0980-\u09ff]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function normalizeDomain(input?: string | null): string | null {
  if (!input) return null;
  const trimmed = input.trim().toLowerCase();
  if (!trimmed) return null;
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const url = new URL(withProto);
    const host = url.hostname.replace(/^www\./, "").trim();
    return host.includes(".") ? host : null;
  } catch {
    return null;
  }
}

export function normalizePhoneSafe(input?: string | null): string | null {
  if (!input || !input.trim()) return null;
  return normalizeBdPhone(input) ?? input.trim();
}

/**
 * Prevents CSV formula injection in Excel/Sheets (=, +, -, @, tab, CR).
 * See docs/blueprint/15-security-qa.md
 */
export function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}
