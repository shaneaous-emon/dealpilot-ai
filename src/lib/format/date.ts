import { formatInTimeZone } from "date-fns-tz";

export const DEFAULT_TIMEZONE = "Asia/Dhaka";

export function formatDate(date: Date | string, timeZone = DEFAULT_TIMEZONE): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return formatInTimeZone(d, timeZone, "d MMM yyyy");
}

export function formatTime(date: Date | string, timeZone = DEFAULT_TIMEZONE): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return formatInTimeZone(d, timeZone, "h:mm a");
}

export function formatDateTime(date: Date | string, timeZone = DEFAULT_TIMEZONE): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return formatInTimeZone(d, timeZone, "d MMM yyyy, h:mm a");
}

export function isPastDue(date: Date | string | null | undefined, now = new Date()): boolean {
  if (!date) return false;
  const d = typeof date === "string" ? new Date(date) : date;
  return d.getTime() < now.getTime();
}
