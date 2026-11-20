import { beforeEach, describe, expect, it } from "vitest";
import {
  generateInviteToken,
  getInviteExpiry,
  hashToken,
  isInvitationValid,
} from "@/lib/auth/tokens";
import { enforceRateLimit, resetRateLimiter } from "@/lib/rate-limit";
import { AppError } from "@/lib/errors";

describe("invitation tokens", () => {
  it("generates unique high-entropy tokens and deterministic SHA-256 hashes", () => {
    const t1 = generateInviteToken();
    const t2 = generateInviteToken();
    expect(t1).not.toBe(t2);
    expect(t1.length).toBeGreaterThanOrEqual(32);

    const h1 = hashToken(t1);
    expect(h1).toBe(hashToken(t1));
    expect(h1).toHaveLength(64);
    expect(h1).not.toBe(t1);
  });

  it("validates active, expired, revoked and accepted invitations", () => {
    const now = new Date("2026-11-20T12:00:00Z");
    const future = getInviteExpiry(now);
    const past = new Date("2026-11-19T12:00:00Z");

    expect(isInvitationValid({ expiresAt: future, acceptedAt: null, revokedAt: null }, now)).toEqual({
      valid: true,
    });
    expect(isInvitationValid({ expiresAt: past, acceptedAt: null, revokedAt: null }, now)).toEqual({
      valid: false,
      reason: "expired",
    });
    expect(isInvitationValid({ expiresAt: future, acceptedAt: null, revokedAt: now }, now)).toEqual({
      valid: false,
      reason: "revoked",
    });
    expect(isInvitationValid({ expiresAt: future, acceptedAt: now, revokedAt: null }, now)).toEqual({
      valid: false,
      reason: "accepted",
    });
  });
});

describe("rate limiter", () => {
  beforeEach(() => {
    resetRateLimiter();
  });

  it("allows up to limit requests and throws RATE_LIMITED afterward until window expires", () => {
    const t0 = 1_000_000;
    for (let i = 0; i < 5; i++) {
      expect(() =>
        enforceRateLimit({ key: "login:1.2.3.4:a@b.com", limit: 5, windowMs: 60_000, now: t0 }),
      ).not.toThrow();
    }

    expect(() =>
      enforceRateLimit({ key: "login:1.2.3.4:a@b.com", limit: 5, windowMs: 60_000, now: t0 + 1000 }),
    ).toThrow(AppError);

    // After window expires, allowed again
    expect(() =>
      enforceRateLimit({ key: "login:1.2.3.4:a@b.com", limit: 5, windowMs: 60_000, now: t0 + 61_000 }),
    ).not.toThrow();
  });
});
