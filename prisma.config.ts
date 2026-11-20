import "dotenv/config";
import { defineConfig, env } from "prisma/config";

// Prisma 7 config. Loads .env (create it from .env.example; never commit it).
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: env("DATABASE_URL"),
    shadowDatabaseUrl: env("SHADOW_DATABASE_URL"),
  },
});
