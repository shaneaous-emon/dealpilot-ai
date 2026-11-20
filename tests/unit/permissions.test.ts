import { describe, expect, it } from "vitest";
import {
  canAccessRecord,
  DEFAULT_WORKSPACE_SETTINGS,
  hasPermission,
  requirePermission,
  type OrgContext,
} from "@/lib/permissions";
import { ROLE_PRESETS, type PermissionKey, type RoleKey } from "@/lib/permissions/catalogue";
import { AppError } from "@/lib/errors";

function makeCtx(
  roleKey: RoleKey,
  overrides?: {
    userId?: string;
    organizationId?: string;
    bdVisibility?: "own" | "all";
  },
): OrgContext {
  const preset = ROLE_PRESETS[roleKey];
  return {
    userId: overrides?.userId ?? "user-1",
    organizationId: overrides?.organizationId ?? "org-a",
    roleKey,
    roleName: preset.name,
    permissions: new Set<PermissionKey>(preset.permissions),
    user: { id: overrides?.userId ?? "user-1", name: "Test", email: "test@example.com", image: null },
    organization: {
      id: overrides?.organizationId ?? "org-a",
      name: "Org A",
      slug: "org-a",
      timezone: "Asia/Dhaka",
      defaultCurrency: "BDT",
      locale: "en",
      industry: null,
      settings: {
        ...DEFAULT_WORKSPACE_SETTINGS,
        bdVisibility: overrides?.bdVisibility ?? "own",
      },
    },
  };
}

describe("permissions & access control", () => {
  it("grants owner all permissions and blocks BD from owner-only actions", () => {
    const owner = makeCtx("owner");
    const bd = makeCtx("bd_executive");

    expect(hasPermission(owner, "workspace.manage")).toBe(true);
    expect(hasPermission(owner, "audit.read")).toBe(true);
    expect(hasPermission(owner, "proposals.approve")).toBe(true);

    expect(hasPermission(bd, "workspace.manage")).toBe(false);
    expect(hasPermission(bd, "audit.read")).toBe(false);
    expect(hasPermission(bd, "proposals.approve")).toBe(false);
    expect(() => requirePermission(bd, "audit.read")).toThrow(AppError);
  });

  it("denies cross-organization record access regardless of role", () => {
    const ownerA = makeCtx("owner", { organizationId: "org-a" });
    expect(canAccessRecord(ownerA, { organizationId: "org-b", ownerId: "user-1" })).toBe(false);
  });

  it("enforces BD visibility setting (own vs all) within same organization", () => {
    const bdOwn = makeCtx("bd_executive", { userId: "bd-1", bdVisibility: "own" });
    expect(canAccessRecord(bdOwn, { organizationId: "org-a", ownerId: "bd-1" }, "leads.read_all")).toBe(true);
    expect(canAccessRecord(bdOwn, { organizationId: "org-a", ownerId: "bd-2" }, "leads.read_all")).toBe(false);

    const bdAll = makeCtx("bd_executive", { userId: "bd-1", bdVisibility: "all" });
    expect(canAccessRecord(bdAll, { organizationId: "org-a", ownerId: "bd-2" }, "leads.read_all")).toBe(true);
  });

  it("allows sales_manager and viewer with read_all to view records in their org", () => {
    const manager = makeCtx("sales_manager", { userId: "mgr-1" });
    const viewer = makeCtx("viewer", { userId: "view-1" });

    expect(canAccessRecord(manager, { organizationId: "org-a", ownerId: "bd-2" }, "leads.read_all")).toBe(true);
    expect(canAccessRecord(viewer, { organizationId: "org-a", ownerId: "bd-2" }, "leads.read_all")).toBe(true);
  });
});
