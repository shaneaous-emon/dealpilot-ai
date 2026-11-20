// Normalise Bangladeshi mobile numbers to +8801XXXXXXXXX. Returns null if not a valid BD mobile.
export function normalizeBdPhone(input: string): string | null {
  const digits = input.replace(/[^\d+]/g, "").replace(/^\+/, "");
  let local: string;
  if (/^8801\d{9}$/.test(digits)) local = digits.slice(3);
  else if (/^01\d{9}$/.test(digits)) local = digits.slice(1);
  else if (/^1\d{9}$/.test(digits)) local = digits;
  else return null;
  if (!/^1[3-9]\d{8}$/.test(local)) return null;
  return `+880${local}`;
}
