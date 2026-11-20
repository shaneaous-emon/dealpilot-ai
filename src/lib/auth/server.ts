import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { prisma } from "@/lib/db/client";
import { getServerEnv } from "@/lib/env";
import { logger } from "@/lib/logger";

const env = getServerEnv();

// Store last dev password reset link in memory so local non-SMTP testing can display it safely in dev.
const devResetLinks = new Map<string, { url: string; createdAt: number }>();

export function getDevResetLink(email: string): string | null {
  if (process.env.NODE_ENV === "production") return null;
  const entry = devResetLinks.get(email.toLowerCase().trim());
  if (!entry) return null;
  if (Date.now() - entry.createdAt > 15 * 60 * 1000) {
    devResetLinks.delete(email.toLowerCase().trim());
    return null;
  }
  return entry.url;
}

const trustedOrigins = Array.from(
  new Set(
    [
      env.BETTER_AUTH_URL,
      env.NEXT_PUBLIC_APP_URL,
      "http://localhost:3000",
      "http://localhost:3001",
      "http://localhost:3011",
      "https://*.vercel.app",
      process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null,
      process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : null,
      process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
        : null,
    ].filter((origin): origin is string => Boolean(origin)),
  ),
);

const isHttpsDeployment = Boolean(process.env.VERCEL) || env.BETTER_AUTH_URL.startsWith("https://");

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins,
  rateLimit: {
    enabled: false, // Enforced in /api/auth/[...all]/route.ts (5 attempts / 15 min per IP+email)
  },
  database: prismaAdapter(prisma, {
    provider: "mysql",
  }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true, // Invitation-only signup; first Owner created via seed/setup
    minPasswordLength: 8,
    maxPasswordLength: 128,
    async sendResetPassword({ user, url }) {
      if (process.env.NODE_ENV !== "production") {
        devResetLinks.set(user.email.toLowerCase(), { url, createdAt: Date.now() });
        logger.info({ email: user.email }, "Password reset requested (dev link stored locally)");
      } else {
        logger.info({ email: user.email }, "Password reset requested (configure SMTP for production)");
      }
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // refresh daily
    cookieCache: {
      enabled: false, // Always check DB so deactivation takes effect immediately
    },
  },
  advanced: {
    useSecureCookies: isHttpsDeployment,
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttpsDeployment,
    },
  },
  databaseHooks: {
    session: {
      create: {
        async before(session) {
          const user = await prisma.user.findUnique({
            where: { id: session.userId },
            select: {
              id: true,
              status: true,
              memberships: {
                where: { status: "active" },
                select: { organizationId: true },
                orderBy: { createdAt: "asc" },
                take: 1,
              },
            },
          });

          if (!user || user.status !== "active" || user.memberships.length === 0) {
            return false;
          }

          return {
            data: {
              ...session,
              activeOrganizationId: user.memberships[0].organizationId,
            },
          };
        },
      },
    },
  },
  plugins: [nextCookies()],
});
