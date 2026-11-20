import { z } from "zod";

// Server-side environment validation. Secrets must NEVER use the NEXT_PUBLIC_ prefix.
const serverEnvSchema = z.object({
  DATABASE_URL: z.string().startsWith("mysql://", "DATABASE_URL must start with mysql://"),
  DEFAULT_TIMEZONE: z.string().default("Asia/Dhaka"),
  DEFAULT_CURRENCY: z.string().length(3).default("BDT"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | undefined;

export function getServerEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid server environment: ${issues}. Copy .env.example to .env and fill it in.`);
  }
  cached = parsed.data;
  return cached;
}
