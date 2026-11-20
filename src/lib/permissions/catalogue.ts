export const PERMISSION_CATALOGUE = [
  { key: "workspace.manage", description: "Update workspace profile, timezone, currency and settings" },
  { key: "members.invite", description: "Invite new team members to the workspace" },
  { key: "members.manage", description: "Change member roles and deactivate members" },
  { key: "roles.manage", description: "Manage roles and permission presets" },

  { key: "companies.read", description: "View companies" },
  { key: "companies.write", description: "Create, edit and archive companies" },
  { key: "contacts.read", description: "View contacts" },
  { key: "contacts.write", description: "Create, edit and archive contacts" },

  { key: "leads.read_all", description: "View all workspace leads" },
  { key: "leads.read_own", description: "View own/assigned leads" },
  { key: "leads.write", description: "Create and edit leads" },
  { key: "leads.assign", description: "Assign or reassign leads to team members" },
  { key: "leads.import", description: "Import leads from CSV/XLSX" },
  { key: "leads.export", description: "Export leads to CSV" },

  { key: "deals.read_all", description: "View all workspace deals" },
  { key: "deals.write", description: "Create and edit deals" },
  { key: "deals.update_stage", description: "Move deals across pipeline stages" },
  { key: "deals.view_commercials", description: "View restricted deal commercials and margin notes" },

  { key: "tasks.read_team", description: "View team tasks and follow-ups" },
  { key: "tasks.write", description: "Create, update and complete tasks" },

  { key: "ai.use", description: "Use AI Studio and AI draft helpers" },
  { key: "ai.settings", description: "Configure AI provider, quotas and sensitive data guard" },

  { key: "proposals.read", description: "View proposals" },
  { key: "proposals.write", description: "Create and edit proposals" },
  { key: "proposals.approve", description: "Approve or reject submitted proposals" },
  { key: "pricing.manage", description: "Edit proposal line-item pricing and price catalog" },

  { key: "analytics.personal", description: "View personal sales performance and KPIs" },
  { key: "analytics.team", description: "View team and management analytics" },

  { key: "integrations.manage", description: "Connect and configure external integrations" },
  { key: "audit.read", description: "View workspace audit logs" },
  { key: "settings.manage", description: "Manage workspace configuration options and templates" },
] as const;

export type PermissionKey = (typeof PERMISSION_CATALOGUE)[number]["key"];

export type RoleKey = "owner" | "sales_manager" | "bd_executive" | "presales" | "viewer";

export const ROLE_PRESETS: Record<
  RoleKey,
  { name: string; permissions: readonly PermissionKey[] }
> = {
  owner: {
    name: "Workspace Owner",
    permissions: PERMISSION_CATALOGUE.map((p) => p.key),
  },
  sales_manager: {
    name: "Sales Manager",
    permissions: [
      "members.invite",
      "companies.read",
      "companies.write",
      "contacts.read",
      "contacts.write",
      "leads.read_all",
      "leads.read_own",
      "leads.write",
      "leads.assign",
      "leads.import",
      "leads.export",
      "deals.read_all",
      "deals.write",
      "deals.update_stage",
      "deals.view_commercials",
      "tasks.read_team",
      "tasks.write",
      "ai.use",
      "proposals.read",
      "proposals.write",
      "proposals.approve",
      "pricing.manage",
      "analytics.personal",
      "analytics.team",
      "settings.manage",
    ],
  },
  bd_executive: {
    name: "BD Executive",
    permissions: [
      "companies.read",
      "companies.write",
      "contacts.read",
      "contacts.write",
      "leads.read_own",
      "leads.write",
      "deals.write",
      "deals.update_stage",
      "tasks.write",
      "ai.use",
      "proposals.read",
      "proposals.write",
      "analytics.personal",
    ],
  },
  presales: {
    name: "Presales / Proposal Manager",
    permissions: [
      "companies.read",
      "contacts.read",
      "leads.read_own",
      "deals.read_all",
      "tasks.write",
      "ai.use",
      "proposals.read",
      "proposals.write",
      "pricing.manage",
      "analytics.personal",
    ],
  },
  viewer: {
    name: "Viewer / Management",
    permissions: [
      "companies.read",
      "contacts.read",
      "leads.read_all",
      "deals.read_all",
      "tasks.read_team",
      "proposals.read",
      "analytics.personal",
      "analytics.team",
    ],
  },
};
