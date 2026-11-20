import { expect, test } from "@playwright/test";

const OWNER_EMAIL = process.env.SEED_OWNER_EMAIL || "emon@dcastalia.com";
const OWNER_PASSWORD = process.env.SEED_OWNER_PASSWORD || "DealPilot@2026";

test.describe("Phase 1 — Auth, Workspace, Invitations & RBAC", () => {
  test("owner login -> invite BD -> accept -> role restriction -> deactivate blocks login", async ({
    browser,
    page,
    baseURL,
  }, testInfo) => {
    const uniqueEmail = `e2e-bd-${testInfo.project.name}-${Date.now()}@dcastalia.test`;
    const memberPassword = "MemberPass@2026";

    // 1. Unauthenticated access redirects to /login
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);

    // 2. Owner signs in
    await page.getByLabel("Work email").fill(OWNER_EMAIL);
    await page.getByLabel("Password", { exact: true }).fill(OWNER_PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: /Welcome back/i })).toBeVisible();

    // 3. Owner invites a new BD Executive
    await page.goto("/settings/members");
    await expect(page.getByRole("heading", { name: "Members & Roles" })).toBeVisible();

    await page.getByRole("button", { name: "Invite member" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByLabel("Work email").fill(uniqueEmail);
    await dialog.getByLabel("Role", { exact: true }).selectOption("bd_executive");
    await dialog.getByRole("button", { name: "Create invite link" }).click();

    const inviteInput = dialog.getByTestId("generated-invite-url");
    await expect(inviteInput).toBeVisible({ timeout: 10_000 });
    const inviteUrl = await inviteInput.inputValue();
    expect(inviteUrl).toContain("/invite/");

    // Close dialog
    await dialog.getByRole("button", { name: "Close", exact: true }).click();

    // 4. Invited user accepts invite in an isolated browser context
    const memberContext = await browser.newContext({ baseURL });
    const memberPage = await memberContext.newPage();

    await memberPage.goto(inviteUrl);
    await expect(memberPage.getByText(/Join Dcastalia Limited/i)).toBeVisible();
    await memberPage.getByLabel("Full name").fill("E2E BD Executive");
    await memberPage.getByLabel("Create password").fill(memberPassword);
    await memberPage.getByRole("button", { name: "Accept invitation & continue" }).click();

    await expect(memberPage).toHaveURL(/\/dashboard/, { timeout: 15_000 });
    await expect(memberPage.getByRole("heading", { name: /Welcome back, E2E BD Executive/i })).toBeVisible();

    // 5. BD Executive is blocked from Owner-only pages & APIs (server-side 403)
    await memberPage.goto("/settings/audit");
    await expect(memberPage.getByRole("heading", { name: "Access denied" })).toBeVisible();

    const forbiddenApi = await memberPage.request.get("/api/v1/invitations");
    expect(forbiddenApi.status()).toBe(403);

    // 6. Owner deactivates the BD Executive
    await page.reload();
    const memberRow = page
      .locator("tr", { hasText: uniqueEmail })
      .filter({ hasText: "E2E BD Executive" });
    await expect(memberRow).toBeVisible();
    await memberRow.getByRole("button", { name: "Deactivate" }).click();
    await page.getByRole("button", { name: "Deactivate member" }).click();
    await expect(memberRow.getByText("Deactivated")).toBeVisible({ timeout: 10_000 });

    // 7. Deactivated member cannot sign in
    await memberContext.clearCookies();
    await memberPage.goto("/login");
    await memberPage.getByLabel("Work email").fill(uniqueEmail);
    await memberPage.getByLabel("Password", { exact: true }).fill(memberPassword);
    await memberPage.getByRole("button", { name: "Sign in" }).click();
    await expect(memberPage.getByRole("alert")).toBeVisible({ timeout: 10_000 });
    await expect(memberPage).toHaveURL(/\/login/);

    await memberContext.close();

    // 8. Owner sees audit log entries
    await page.goto("/settings/audit");
    await expect(page.getByRole("heading", { name: "Audit Log" })).toBeVisible();
    await expect(page.getByText("member.deactivated").first()).toBeVisible();
  });
});
