import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { assertSafePublicUrl, isPrivateOrReservedIp } from "@/lib/fetcher/ssrf-guard";
import { safeFetchHtml } from "@/lib/fetcher/safe-fetch";
import { AppError } from "@/lib/errors";

describe("SSRF guard & safeFetchHtml", () => {
  it("blocks private, loopback, link-local, metadata, and IPv6 local addresses", () => {
    expect(isPrivateOrReservedIp("127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("10.0.0.5")).toBe(true);
    expect(isPrivateOrReservedIp("172.16.5.1")).toBe(true);
    expect(isPrivateOrReservedIp("192.168.1.10")).toBe(true);
    expect(isPrivateOrReservedIp("169.254.169.254")).toBe(true);
    expect(isPrivateOrReservedIp("::1")).toBe(true);
    expect(isPrivateOrReservedIp("fe80::1")).toBe(true);
    expect(isPrivateOrReservedIp("::ffff:127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("93.184.216.34")).toBe(false);
  });

  it("blocks localhost, non-http protocols, and DNS resolving to private IPs", async () => {
    await expect(assertSafePublicUrl("http://127.0.0.1:3000")).rejects.toThrow(AppError);
    await expect(assertSafePublicUrl("http://localhost/admin")).rejects.toThrow(AppError);
    await expect(assertSafePublicUrl("http://169.254.169.254/latest/meta-data")).rejects.toThrow(AppError);
    await expect(assertSafePublicUrl("file:///etc/passwd")).rejects.toThrow(AppError);

    // DNS rebinding / private IP resolution
    await expect(
      assertSafePublicUrl("https://evil.example.com", async () => [{ address: "10.20.30.40" }]),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("re-checks SSRF guard after HTTP redirects and blocks redirect to private IP", async () => {
    const publicLookup = async (host: string) => {
      if (host === "public.example.com") return [{ address: "93.184.216.34" }];
      if (host === "internal.corp") return [{ address: "192.168.0.50" }];
      return [{ address: "127.0.0.1" }];
    };

    const mockFetch = async () =>
      new Response(null, {
        status: 302,
        headers: { location: "http://internal.corp/secret" },
      });

    await expect(
      safeFetchHtml("https://public.example.com", {
        fetchImpl: mockFetch,
        lookup: publicLookup,
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
