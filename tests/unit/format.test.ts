import { describe, expect, it } from "vitest";
import { formatBDT, formatBDTCompact } from "@/lib/format/money";
import { normalizeBdPhone } from "@/lib/format/phone";

describe("formatBDT", () => {
  it("uses Lakh/Crore grouping", () => {
    expect(formatBDT(350000)).toBe("৳ 3,50,000");
    expect(formatBDT("12500000.5")).toBe("৳ 1,25,00,000.5");
  });
  it("handles invalid input", () => {
    expect(formatBDT("abc")).toBe("—");
  });
  it("compacts for dashboards", () => {
    expect(formatBDTCompact(3200000)).toBe("৳32L");
    expect(formatBDTCompact(12000000)).toBe("৳1.2Cr");
    expect(formatBDTCompact(45000)).toBe("৳45K");
  });
});

describe("normalizeBdPhone", () => {
  it.each([
    ["01712345678", "+8801712345678"],
    ["+880 1712-345678", "+8801712345678"],
    ["8801712345678", "+8801712345678"],
  ])("%s -> %s", (input, out) => {
    expect(normalizeBdPhone(input)).toBe(out);
  });
  it("rejects invalid numbers", () => {
    expect(normalizeBdPhone("0212345678")).toBeNull();
    expect(normalizeBdPhone("01212345678")).toBeNull();
  });
});
