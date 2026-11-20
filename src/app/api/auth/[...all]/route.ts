import { NextResponse } from "next/server";
import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth/server";
import { checkRateLimit } from "@/lib/rate-limit";

const handlers = toNextJsHandler(auth);

const AUTH_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const AUTH_LIMIT = 5;

function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return req.headers.get("x-real-ip") ?? "local";
}

export async function GET(req: Request) {
  return handlers.GET(req);
}

export async function POST(req: Request) {
  const url = new URL(req.url);
  const path = url.pathname;

  // Rate limit login and password reset endpoints (5 attempts / 15 min per IP + email)
  if (
    path.endsWith("/sign-in/email") ||
    path.endsWith("/request-password-reset") ||
    path.endsWith("/forget-password")
  ) {
    const ip = getClientIp(req);
    let emailKey = "unknown";
    try {
      const cloned = req.clone();
      const body = (await cloned.json()) as { email?: string };
      if (typeof body?.email === "string") {
        emailKey = body.email.toLowerCase().trim();
      }
    } catch {
      // Ignore parse errors; Better Auth will validate the body
    }

    // Bypass rate limit only if explicitly disabled in E2E test runs via env
    if (process.env.DISABLE_RATE_LIMIT !== "true") {
      const rl = checkRateLimit({
        key: `auth:${path}:${ip}:${emailKey}`,
        limit: AUTH_LIMIT,
        windowMs: AUTH_WINDOW_MS,
      });
      if (!rl.allowed) {
        return NextResponse.json(
          {
            ok: false,
            error: {
              code: "RATE_LIMITED",
              message: "Too many attempts. Please wait a few minutes and try again.",
            },
          },
          { status: 429 },
        );
      }
    }
  }

  return handlers.POST(req);
}
