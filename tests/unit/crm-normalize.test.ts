import { describe, expect, it } from "vitest";
import {
  escapeCsvCell,
  normalizeCompanyName,
  normalizeDomain,
  normalizePhoneSafe,
} from "@/modules/crm/normalize";

describe("CRM normalization & CSV safety", () => {
  it("normalizes company names by stripping common suffixes and punctuation", () => {
    expect(normalizeCompanyName("Dcastalia Limited.")).toBe("dcastalia");
    expect(normalizeCompanyName("Sheltech (Pvt.) Ltd.")).toBe("sheltech");
    expect(normalizeCompanyName("Acme Corp, Inc.")).toBe("acme");
  });

  it("extracts normalized domain from URLs and bare hostnames", () => {
    expect(normalizeDomain("https://www.Dcastalia.com/about")).toBe("dcastalia.com");
    expect(normalizeDomain("http://example.co.bd")).toBe("example.co.bd");
    expect(normalizeDomain("sheltech.com.bd")).toBe("sheltech.com.bd");
    expect(normalizeDomain("invalid")).toBeNull();
    expect(normalizeDomain("")).toBeNull();
  });

  it("normalizes Bangladesh phone numbers to +880", () => {
    expect(normalizePhoneSafe("01711-000000")).toBe("+8801711000000");
    expect(normalizePhoneSafe("8801812345678")).toBe("+8801812345678");
    expect(normalizePhoneSafe("+1 555 123 4567")).toBe("+1 555 123 4567");
    expect(normalizePhoneSafe("  ")).toBeNull();
  });

  it("neutralizes CSV formula injection prefixes (=, +, -, @, tab, CR)", () => {
    expect(escapeCsvCell("=CMD('calc')")).toBe("'=CMD('calc')");
    expect(escapeCsvCell("+8801711000000")).toBe("'+8801711000000");
    expect(escapeCsvCell("-1+1")).toBe("'-1+1");
    expect(escapeCsvCell("@SUM(A1:A2)")).toBe("'@SUM(A1:A2)");
    expect(escapeCsvCell("Dcastalia, Ltd.")).toBe('"Dcastalia, Ltd."');
    expect(escapeCsvCell('She said "Hi"')).toBe('"She said ""Hi"""');
  });
});
