import "dotenv/config";
import { defineConfig } from "prisma/config";

// Prisma 7 config. Uses fallback placeholder during build-time `prisma generate` on Vercel
// when DATABASE_URL is not yet supplied to `postinstall`.
const fallbackDbUrl = "mysql://dealpilot_user:placeholder@127.0.0.1:3306/dealpilot_ai";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.DATABASE_URL ?? fallbackDbUrl,
    shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL ?? fallbackDbUrl,
  },
});
