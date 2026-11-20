import { expect, test } from "@playwright/test";

const OWNER_EMAIL = process.env.SEED_OWNER_EMAIL || "emon@dcastalia.com";
const OWNER_PASSWORD = process.env.SEED_OWNER_PASSWORD || "DealPilot@2026";

test.describe("End-to-End BD Flow (CRM -> Deal -> Pipeline -> Task -> Proposal -> AI -> Analytics)", () => {
  test("executes full workflow across desktop & mobile viewports", async ({ page }, testInfo) => {
    test.setTimeout(60_000);
    const suffix = `${testInfo.project.name}-${Date.now()}`;
    const companyName = `E2E BD Co ${suffix}`;

    // 1. Sign in as Owner
    await page.goto("/login");
    await page.getByLabel("Work email").fill(OWNER_EMAIL);
    await page.getByLabel("Password", { exact: true }).fill(OWNER_PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });

    // 2. Quick Create Lead
    await page.goto("/leads");
    await page.getByRole("button", { name: "New Lead" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Company name *").fill(companyName);
    await dialog.getByLabel("Primary contact").fill("Tariq Ahmed");
    await dialog.getByLabel("Phone / WhatsApp").fill("01711223344");
    await dialog.getByLabel("Estimated value (BDT)").fill("450000");
    await dialog.getByRole("button", { name: "Create Lead" }).click();
    await expect(dialog).toBeHidden({ timeout: 10_000 });

    // Open lead detail & Convert to Deal
    await page.getByRole("link", { name: new RegExp(companyName) }).first().click();
    await expect(page).toHaveURL(/\/leads\//, { timeout: 10_000 });
    await page.getByRole("button", { name: "Convert to Deal" }).click();
    await expect(page).toHaveURL(/\/deals\//, { timeout: 15_000 });

    // 3. Open Pipeline & verify card visible
    await page.goto("/pipeline");
    await expect(page.getByText(`${companyName} — Opportunity`)).toBeVisible();

    // 4. Create Proposal from Deal
    await page.goto("/proposals");
    await page.getByRole("button", { name: "New Proposal" }).click();
    const propDialog = page.getByRole("dialog");
    await propDialog
      .getByLabel("Deal *")
      .selectOption({ label: `${companyName} — ${companyName} — Opportunity` });
    await propDialog.getByRole("button", { name: "Create Draft" }).click();
    await expect(page).toHaveURL(/\/proposals\//, { timeout: 15_000 });
    await expect(page.getByText("Proposal Narrative Sections")).toBeVisible();

    // 5. AI Studio Communication draft
    await page.goto("/ai");
    await page.getByRole("button", { name: "Generate Draft" }).click();
    await expect(page.getByLabel("Draft message body")).toBeVisible({ timeout: 10_000 });

    // 6. Tasks & Analytics load cleanly
    await page.goto("/tasks");
    await expect(page.getByRole("heading", { name: "Tasks & Follow-ups" })).toBeVisible();

    await page.goto("/analytics");
    await expect(page.getByRole("heading", { name: "Analytics & Reports" })).toBeVisible();
  });
});
