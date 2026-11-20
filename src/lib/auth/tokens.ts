import crypto from "node:crypto";

export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export function generateInviteToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function getInviteExpiry(now = new Date()): Date {
  return new Date(now.getTime() + INVITE_TTL_MS);
}

export function isInvitationValid(
  invitation: { expiresAt: Date; acceptedAt: Date | null; revokedAt: Date | null },
  now = new Date(),
): { valid: true } | { valid: false; reason: "accepted" | "revoked" | "expired" } {
  if (invitation.acceptedAt) return { valid: false, reason: "accepted" };
  if (invitation.revokedAt) return { valid: false, reason: "revoked" };
  if (invitation.expiresAt.getTime() <= now.getTime()) return { valid: false, reason: "expired" };
  return { valid: true };
}
