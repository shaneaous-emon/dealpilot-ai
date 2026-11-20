import { expect, test } from "@playwright/test";

test("health endpoint reports database ok", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body.ok).toBe(true);
  expect(body.db.ok).toBe(true);
});

test("home page shows connected database", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "DealPilot AI" })).toBeVisible();
  await expect(page.getByTestId("db-status")).toContainText("Connected");
});
