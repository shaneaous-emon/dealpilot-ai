import { z } from "zod";

function defaultAppUrl(): string {
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return "http://localhost:3000";
}

// Server-side environment validation. Secrets must NEVER use the NEXT_PUBLIC_ prefix.
const serverEnvSchema = z.object({
  DATABASE_URL: z
    .string()
    .startsWith("mysql://", "DATABASE_URL must start with mysql://")
    .default("mysql://dealpilot_user:local@127.0.0.1:3306/dealpilot_ai"),
  DEFAULT_TIMEZONE: z.string().default("Asia/Dhaka"),
  DEFAULT_CURRENCY: z.string().length(3).default("BDT"),
  BETTER_AUTH_SECRET: z
    .string()
    .min(16, "BETTER_AUTH_SECRET must be at least 16 characters")
    .default("dev-only-secret-change-me-in-env"),
  BETTER_AUTH_URL: z.string().url().default(defaultAppUrl()),
  NEXT_PUBLIC_APP_URL: z.string().url().default(defaultAppUrl()),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | undefined;

export function getServerEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(
      `Invalid server environment: ${issues}. Copy .env.example to .env and fill it in.`,
    );
  }
  cached = parsed.data;
  return cached;
}
