import dns from "node:dns/promises";
import net from "node:net";
import { AppError } from "@/lib/errors";

function ipv4ToInt(ip: string): number {
  const parts = ip.split(".").map((n) => Number(n));
  if (parts.length !== 4 || parts.some((p) => !Number.isInteger(p) || p < 0 || p > 255)) {
    return -1;
  }
  return ((parts[0]! << 24) | (parts[1]! << 16) | (parts[2]! << 8) | parts[3]!) >>> 0;
}

function inCidr4(ipInt: number, base: string, maskBits: number): boolean {
  const baseInt = ipv4ToInt(base);
  const mask = maskBits === 0 ? 0 : (~0 << (32 - maskBits)) >>> 0;
  return (ipInt & mask) === (baseInt & mask);
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const trimmed = ip.trim().toLowerCase();
  const ver = net.isIP(trimmed);
  if (ver === 4) {
    const num = ipv4ToInt(trimmed);
    if (num < 0) return true;
    return (
      inCidr4(num, "0.0.0.0", 8) ||
      inCidr4(num, "10.0.0.0", 8) ||
      inCidr4(num, "100.64.0.0", 10) ||
      inCidr4(num, "127.0.0.0", 8) ||
      inCidr4(num, "169.254.0.0", 16) ||
      inCidr4(num, "172.16.0.0", 12) ||
      inCidr4(num, "192.0.0.0", 24) ||
      inCidr4(num, "192.168.0.0", 16) ||
      inCidr4(num, "198.18.0.0", 15) ||
      inCidr4(num, "224.0.0.0", 4) ||
      inCidr4(num, "240.0.0.0", 4)
    );
  }
  if (ver === 6) {
    if (trimmed === "::" || trimmed === "::1") return true;
    if (trimmed.startsWith("::ffff:")) {
      const v4 = trimmed.slice("::ffff:".length);
      return isPrivateOrReservedIp(v4);
    }
    if (/^(fc|fd)/i.test(trimmed)) return true; // Unique local fc00::/7
    if (/^fe[89ab]/i.test(trimmed)) return true; // Link-local fe80::/10
    if (trimmed.startsWith("ff")) return true; // Multicast
    return false;
  }
  return true;
}

export type LookupFn = (hostname: string) => Promise<{ address: string }[]>;

const defaultLookup: LookupFn = async (hostname) =>
  dns.lookup(hostname, { all: true });

export async function assertSafePublicUrl(
  rawUrl: string,
  lookup: LookupFn = defaultLookup,
): Promise<URL> {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    throw new AppError("VALIDATION_ERROR", "Invalid URL provided.");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new AppError("FORBIDDEN", "Only http and https URLs are allowed.");
  }

  if (url.username || url.password) {
    throw new AppError("FORBIDDEN", "URLs with embedded credentials are not allowed.");
  }

  const host = url.hostname.toLowerCase();
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    throw new AppError("FORBIDDEN", "Local or internal hostnames are blocked.");
  }

  // Direct IP literal
  if (net.isIP(host) !== 0) {
    if (isPrivateOrReservedIp(host)) {
      throw new AppError("FORBIDDEN", "Private or reserved IP addresses are blocked.");
    }
    return url;
  }

  let records: { address: string }[];
  try {
    records = await lookup(host);
  } catch {
    throw new AppError("VALIDATION_ERROR", `Could not resolve hostname: ${host}`);
  }

  if (!records || records.length === 0) {
    throw new AppError("VALIDATION_ERROR", `No DNS records found for ${host}`);
  }

  for (const rec of records) {
    if (isPrivateOrReservedIp(rec.address)) {
      throw new AppError(
        "FORBIDDEN",
        `Target resolves to a blocked private/reserved IP (${rec.address}).`,
      );
    }
  }

  return url;
}
