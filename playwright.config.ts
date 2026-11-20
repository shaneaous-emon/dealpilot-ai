import { defineConfig, devices } from "@playwright/test";

// Optional: PW_CHANNEL=chrome uses an installed Google Chrome instead of the downloaded browser.
const channel = process.env.PW_CHANNEL || undefined;
const port = Number(process.env.PLAYWRIGHT_PORT || 3011);
const baseURL = `http://localhost:${port}`;

const inheritedEnv = Object.fromEntries(
  Object.entries(process.env).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
);

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  use: { baseURL },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel } },
    { name: "mobile", use: { ...devices["Pixel 7"], channel } },
  ],
  webServer: {
    command: `npm run build && npm run start -- -p ${port}`,
    url: `${baseURL}/api/health`,
    reuseExistingServer: process.env.PLAYWRIGHT_REUSE_SERVER === "1",
    timeout: 180_000,
    env: {
      ...inheritedEnv,
      PORT: String(port),
      BETTER_AUTH_URL: baseURL,
      NEXT_PUBLIC_APP_URL: baseURL,
    },
  },
});
