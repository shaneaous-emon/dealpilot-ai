import { AppError } from "@/lib/errors";
import type { PermissionKey, RoleKey } from "./catalogue";

export interface AutomationConfig {
  leadFirstTouchEnabled: boolean;
  leadFirstTouchHours: number;
  proposalSentFollowUpEnabled: boolean;
  proposalSentFollowUpDays: number;
  staleDealAlertEnabled: boolean;
  overdueTaskAlertEnabled: boolean;
  dailyBriefEnabled: boolean;
}

export const DEFAULT_AUTOMATIONS: AutomationConfig = {
  leadFirstTouchEnabled: true,
  leadFirstTouchHours: 24,
  proposalSentFollowUpEnabled: true,
  proposalSentFollowUpDays: 3,
  staleDealAlertEnabled: true,
  overdueTaskAlertEnabled: true,
  dailyBriefEnabled: true,
};

export interface WorkspaceSettings {
  aiEnabled: boolean;
  sensitiveDataGuard: boolean;
  bdVisibility: "own" | "all";
  vatPercent: number;
  proposalPrefix: string;
  staleDealDays: number;
  automations: AutomationConfig;
}

export const DEFAULT_WORKSPACE_SETTINGS: WorkspaceSettings = {
  aiEnabled: true,
  sensitiveDataGuard: true,
  bdVisibility: "own",
  vatPercent: 0,
  proposalPrefix: "DC-PRP",
  staleDealDays: 10,
  automations: { ...DEFAULT_AUTOMATIONS },
};

export function parseWorkspaceSettings(raw: unknown): WorkspaceSettings {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_WORKSPACE_SETTINGS, automations: { ...DEFAULT_AUTOMATIONS } };
  }
  const obj = raw as Record<string, unknown>;
  const auto =
    obj.automations && typeof obj.automations === "object"
      ? (obj.automations as Record<string, unknown>)
      : {};

  return {
    aiEnabled:
      typeof obj.aiEnabled === "boolean" ? obj.aiEnabled : DEFAULT_WORKSPACE_SETTINGS.aiEnabled,
    sensitiveDataGuard:
      typeof obj.sensitiveDataGuard === "boolean"
        ? obj.sensitiveDataGuard
        : DEFAULT_WORKSPACE_SETTINGS.sensitiveDataGuard,
    bdVisibility: obj.bdVisibility === "all" ? "all" : "own",
    vatPercent:
      typeof obj.vatPercent === "number" && obj.vatPercent >= 0 && obj.vatPercent <= 100
        ? obj.vatPercent
        : DEFAULT_WORKSPACE_SETTINGS.vatPercent,
    proposalPrefix:
      typeof obj.proposalPrefix === "string" && obj.proposalPrefix.trim().length > 0
        ? obj.proposalPrefix.trim()
        : DEFAULT_WORKSPACE_SETTINGS.proposalPrefix,
    staleDealDays:
      typeof obj.staleDealDays === "number" && obj.staleDealDays >= 1
        ? obj.staleDealDays
        : DEFAULT_WORKSPACE_SETTINGS.staleDealDays,
    automations: {
      leadFirstTouchEnabled:
        typeof auto.leadFirstTouchEnabled === "boolean"
          ? auto.leadFirstTouchEnabled
          : DEFAULT_AUTOMATIONS.leadFirstTouchEnabled,
      leadFirstTouchHours:
        typeof auto.leadFirstTouchHours === "number" && auto.leadFirstTouchHours >= 1
          ? auto.leadFirstTouchHours
          : DEFAULT_AUTOMATIONS.leadFirstTouchHours,
      proposalSentFollowUpEnabled:
        typeof auto.proposalSentFollowUpEnabled === "boolean"
          ? auto.proposalSentFollowUpEnabled
          : DEFAULT_AUTOMATIONS.proposalSentFollowUpEnabled,
      proposalSentFollowUpDays:
        typeof auto.proposalSentFollowUpDays === "number" && auto.proposalSentFollowUpDays >= 1
          ? auto.proposalSentFollowUpDays
          : DEFAULT_AUTOMATIONS.proposalSentFollowUpDays,
      staleDealAlertEnabled:
        typeof auto.staleDealAlertEnabled === "boolean"
          ? auto.staleDealAlertEnabled
          : DEFAULT_AUTOMATIONS.staleDealAlertEnabled,
      overdueTaskAlertEnabled:
        typeof auto.overdueTaskAlertEnabled === "boolean"
          ? auto.overdueTaskAlertEnabled
          : DEFAULT_AUTOMATIONS.overdueTaskAlertEnabled,
      dailyBriefEnabled:
        typeof auto.dailyBriefEnabled === "boolean"
          ? auto.dailyBriefEnabled
          : DEFAULT_AUTOMATIONS.dailyBriefEnabled,
    },
  };
}

export interface OrgContext {
  userId: string;
  organizationId: string;
  roleKey: RoleKey;
  roleName: string;
  permissions: ReadonlySet<PermissionKey>;
  user: {
    id: string;
    name: string;
    email: string;
    image: string | null;
  };
  organization: {
    id: string;
    name: string;
    slug: string;
    timezone: string;
    defaultCurrency: string;
    locale: string;
    industry: string | null;
    settings: WorkspaceSettings;
  };
}

export function hasPermission(ctx: OrgContext, key: PermissionKey): boolean {
  return ctx.permissions.has(key);
}

export function requirePermission(ctx: OrgContext, key: PermissionKey): void {
  if (!ctx.permissions.has(key)) {
    throw new AppError("FORBIDDEN", `Missing required permission: ${key}`);
  }
}

export function canAccessRecord(
  ctx: OrgContext,
  record: { organizationId: string; ownerId?: string | null },
  allPermission?: PermissionKey,
): boolean {
  if (record.organizationId !== ctx.organizationId) {
    return false;
  }
  if (ctx.roleKey === "owner" || ctx.roleKey === "sales_manager") {
    return true;
  }
  if (allPermission && ctx.permissions.has(allPermission)) {
    return true;
  }
  if (ctx.organization.settings.bdVisibility === "all") {
    return true;
  }
  return Boolean(record.ownerId && record.ownerId === ctx.userId);
}
