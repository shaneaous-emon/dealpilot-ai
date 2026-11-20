import { AppError } from "@/lib/errors";

interface RateBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateBucket>();

export interface RateLimitOptions {
  key: string;
  limit: number;
  windowMs: number;
  now?: number;
}

export function checkRateLimit({ key, limit, windowMs, now = Date.now() }: RateLimitOptions): {
  allowed: boolean;
  remaining: number;
  resetAt: number;
} {
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    const next: RateBucket = { count: 1, resetAt: now + windowMs };
    buckets.set(key, next);
    return { allowed: true, remaining: Math.max(0, limit - 1), resetAt: next.resetAt };
  }

  if (existing.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: existing.resetAt };
  }

  existing.count += 1;
  return { allowed: true, remaining: Math.max(0, limit - existing.count), resetAt: existing.resetAt };
}

export function enforceRateLimit(options: RateLimitOptions): void {
  const result = checkRateLimit(options);
  if (!result.allowed) {
    const retryAfterSec = Math.max(1, Math.ceil((result.resetAt - (options.now ?? Date.now())) / 1000));
    throw new AppError(
      "RATE_LIMITED",
      `Too many requests. Please try again in ${retryAfterSec} seconds.`,
      429,
      { retryAfterSec },
    );
  }
}

export function resetRateLimiter(): void {
  buckets.clear();
}
