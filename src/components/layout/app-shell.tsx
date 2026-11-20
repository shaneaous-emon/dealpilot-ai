"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  CheckSquare,
  Contact2,
  FileText,
  Kanban,
  LayoutDashboard,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  WifiOff,
  Workflow,
} from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatusChip } from "@/components/shared/status-chip";

export interface ShellUser {
  id: string;
  name: string;
  email: string;
  roleKey: string;
  roleName: string;
  permissions: string[];
  organizationName: string;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  requiredAnyPermission?: string[];
  group?: "main" | "settings";
}

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, group: "main" },
  {
    label: "Leads",
    href: "/leads",
    icon: Target,
    requiredAnyPermission: ["leads.read_all", "leads.read_own"],
    group: "main",
  },
  {
    label: "Companies",
    href: "/companies",
    icon: Building2,
    requiredAnyPermission: ["companies.read"],
    group: "main",
  },
  {
    label: "Contacts",
    href: "/contacts",
    icon: Contact2,
    requiredAnyPermission: ["contacts.read"],
    group: "main",
  },
  {
    label: "Pipeline",
    href: "/pipeline",
    icon: Kanban,
    requiredAnyPermission: ["deals.write", "deals.read_all"],
    group: "main",
  },
  {
    label: "Deals",
    href: "/deals",
    icon: Briefcase,
    requiredAnyPermission: ["deals.write", "deals.read_all"],
    group: "main",
  },
  {
    label: "Tasks",
    href: "/tasks",
    icon: CheckSquare,
    requiredAnyPermission: ["tasks.write", "tasks.read_team"],
    group: "main",
  },
  {
    label: "Meetings",
    href: "/meetings",
    icon: Calendar,
    requiredAnyPermission: ["tasks.write", "tasks.read_team"],
    group: "main",
  },
  {
    label: "AI Studio",
    href: "/ai",
    icon: Sparkles,
    requiredAnyPermission: ["ai.use"],
    group: "main",
  },
  {
    label: "Proposals",
    href: "/proposals",
    icon: FileText,
    requiredAnyPermission: ["proposals.read"],
    group: "main",
  },
  {
    label: "Analytics",
    href: "/analytics",
    icon: BarChart3,
    requiredAnyPermission: ["analytics.personal"],
    group: "main",
  },
  {
    label: "Targets",
    href: "/targets",
    icon: TrendingUp,
    requiredAnyPermission: ["analytics.personal"],
    group: "main",
  },
  {
    label: "Workspace",
    href: "/settings/workspace",
    icon: SlidersHorizontal,
    requiredAnyPermission: ["workspace.manage"],
    group: "settings",
  },
  {
    label: "Members & Roles",
    href: "/settings/members",
    icon: Users,
    requiredAnyPermission: ["members.invite", "members.manage"],
    group: "settings",
  },
  {
    label: "Pipeline Settings",
    href: "/settings/pipeline",
    icon: Kanban,
    requiredAnyPermission: ["settings.manage"],
    group: "settings",
  },
  {
    label: "Knowledge Base",
    href: "/settings/knowledge",
    icon: BookOpen,
    requiredAnyPermission: ["settings.manage"],
    group: "settings",
  },
  {
    label: "AI Settings",
    href: "/settings/ai",
    icon: Sparkles,
    requiredAnyPermission: ["ai.settings"],
    group: "settings",
  },
  {
    label: "Automations",
    href: "/settings/automations",
    icon: Workflow,
    requiredAnyPermission: ["settings.manage"],
    group: "settings",
  },
  {
    label: "Audit Log",
    href: "/settings/audit",
    icon: ShieldCheck,
    requiredAnyPermission: ["audit.read"],
    group: "settings",
  },
];

interface SearchResults {
  companies: { id: string; name: string; domain: string | null }[];
  contacts: { id: string; firstName: string; lastName: string | null; email: string | null; phone: string | null }[];
  leads: { id: string; status: string; health: string; company: { name: string } }[];
  deals?: { id: string; name: string; status: string; company: { name: string } }[];
  proposals?: { id: string; title: string; proposalNumber: string; status: string }[];
}

export function AppShell({
  user,
  notificationsSlot,
  children,
}: {
  user: ShellUser;
  notificationsSlot?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [searchResults, setSearchResults] = React.useState<SearchResults | null>(null);
  const [searching, setSearching] = React.useState(false);

  const isOnline = React.useSyncExternalStore(
    (cb) => {
      window.addEventListener("online", cb);
      window.addEventListener("offline", cb);
      return () => {
        window.removeEventListener("online", cb);
        window.removeEventListener("offline", cb);
      };
    },
    () => navigator.onLine,
    () => true,
  );

  const permissionSet = React.useMemo(() => new Set(user.permissions), [user.permissions]);
  const visibleItems = React.useMemo(
    () =>
      NAV_ITEMS.filter(
        (item) =>
          !item.requiredAnyPermission ||
          item.requiredAnyPermission.some((p) => permissionSet.has(p)),
      ),
    [permissionSet],
  );

  const mainItems = React.useMemo(
    () => visibleItems.filter((i) => i.group === "main"),
    [visibleItems],
  );
  const settingsItems = React.useMemo(
    () => visibleItems.filter((i) => i.group === "settings"),
    [visibleItems],
  );

  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  React.useEffect(() => {
    if (!searchOpen || searchQuery.trim().length < 2) {
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/v1/search?q=${encodeURIComponent(searchQuery.trim())}`);
        if (res.ok) {
          const json = (await res.json()) as { ok: boolean; data?: SearchResults };
          if (json.ok && json.data) setSearchResults(json.data);
        }
      } finally {
        setSearching(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [searchOpen, searchQuery]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await authClient.signOut();
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  const mobileNavItems = React.useMemo(() => {
    const preferred = ["/dashboard", "/leads", "/tasks", "/pipeline"];
    const picked = preferred
      .map((href) => visibleItems.find((i) => i.href === href))
      .filter((i): i is NavItem => Boolean(i));
    return picked.length >= 2 ? picked : visibleItems.slice(0, 4);
  }, [visibleItems]);

  return (
    <div className="flex min-h-screen bg-[var(--surface-subtle)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface)] transition-[width] duration-150 md:flex",
          collapsed ? "w-16" : "w-60",
        )}
      >
        <div className="flex h-14 items-center justify-between border-b border-[var(--border)] px-3">
          {!collapsed ? (
            <Link href="/dashboard" className="flex items-center gap-2 truncate">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-[var(--primary)] text-xs font-bold text-white">
                DP
              </span>
              <span className="truncate text-sm font-semibold tracking-tight">DealPilot AI</span>
            </Link>
          ) : (
            <Link
              href="/dashboard"
              className="mx-auto flex h-7 w-7 items-center justify-center rounded-[8px] bg-[var(--primary)] text-xs font-bold text-white"
              aria-label="DealPilot AI"
            >
              DP
            </Link>
          )}
          {!collapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              className="rounded-[8px] p-1.5 text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        {collapsed ? (
          <div className="flex justify-center border-b border-[var(--border)] py-2">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              className="rounded-[8px] p-1.5 text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
              aria-label="Expand sidebar"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        ) : null}

        <nav className="flex-1 space-y-1 overflow-y-auto p-2" aria-label="Primary navigation">
          {mainItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-[var(--primary)] text-white"
                    : "text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]",
                  collapsed && "justify-center px-0",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed ? <span className="truncate">{item.label}</span> : null}
              </Link>
            );
          })}

          {settingsItems.length > 0 ? (
            <div className="pt-3">
              {!collapsed ? (
                <p className="px-2.5 pb-1 text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
                  Settings
                </p>
              ) : (
                <div className="my-1 border-t border-[var(--border)]" />
              )}
              {settingsItems.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "flex items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-[var(--primary)] text-white"
                        : "text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]",
                      collapsed && "justify-center px-0",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!collapsed ? <span className="truncate">{item.label}</span> : null}
                  </Link>
                );
              })}
            </div>
          ) : null}
        </nav>

        <div className="border-t border-[var(--border)] p-3">
          {!collapsed ? (
            <div className="mb-2 truncate">
              <p className="truncate text-xs font-medium text-[var(--text-primary)]">{user.name}</p>
              <p className="truncate text-[11px] text-[var(--text-secondary)]">{user.roleName}</p>
            </div>
          ) : null}
          <Button
            variant="ghost"
            size="sm"
            onClick={handleSignOut}
            disabled={signingOut}
            className={cn(
              "w-full justify-start text-[var(--text-secondary)]",
              collapsed && "justify-center px-0",
            )}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed ? <span>{signingOut ? "Signing out…" : "Sign out"}</span> : null}
          </Button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4 md:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-[var(--primary)] text-xs font-bold text-white md:hidden">
              DP
            </span>
            <span className="truncate text-sm font-semibold text-[var(--text-primary)]">
              {user.organizationName}
            </span>
            <StatusChip label={user.roleName} tone="neutral" className="hidden sm:inline-flex" />
            {!isOnline ? (
              <StatusChip label="Offline" tone="danger" className="inline-flex items-center gap-1" />
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            {!isOnline ? <WifiOff className="h-4 w-4 text-[var(--danger)] sm:hidden" /> : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSearchOpen(true)}
              className="gap-2 text-[var(--text-secondary)]"
              aria-label="Global search"
            >
              <Search className="h-4 w-4" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden rounded border border-[var(--border)] bg-[var(--surface-subtle)] px-1.5 text-[10px] font-medium lg:inline">
                Ctrl+K
              </kbd>
            </Button>
            {notificationsSlot}
            <span className="hidden text-xs text-[var(--text-secondary)] lg:inline">
              {user.email}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={handleSignOut}
              disabled={signingOut}
              className="md:hidden"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 md:px-6 md:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t border-[var(--border)] bg-[var(--surface)] px-2 md:hidden"
      >
        {mobileNavItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex min-h-[44px] min-w-[60px] flex-col items-center justify-center gap-0.5 rounded-[8px] px-2 text-[11px] font-medium",
                active ? "text-[var(--text-primary)]" : "text-[var(--text-secondary)]",
              )}
            >
              <Icon className={cn("h-5 w-5", active && "stroke-[2.25]")} />
              <span className="truncate">{item.label.split(" ")[0]}</span>
            </Link>
          );
        })}
      </nav>

      {/* Global Search Dialog */}
      <Dialog
        open={searchOpen}
        onOpenChange={(open) => {
          setSearchOpen(open);
          if (!open) {
            setSearchQuery("");
            setSearchResults(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Search DealPilot AI</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              autoFocus
              value={searchQuery}
              onChange={(e) => {
                const val = e.target.value;
                setSearchQuery(val);
                if (val.trim().length < 2) setSearchResults(null);
              }}
              placeholder="Search companies, contacts, leads, deals, proposals…"
            />
            {searching ? (
              <p className="text-xs text-[var(--text-secondary)]">Searching…</p>
            ) : searchResults ? (
              <div className="max-h-72 space-y-3 overflow-y-auto text-sm">
                {searchResults.companies.length > 0 ? (
                  <div>
                    <p className="mb-1 text-xs font-semibold text-[var(--text-muted)] uppercase">
                      Companies
                    </p>
                    {searchResults.companies.map((c) => (
                      <Link
                        key={c.id}
                        href={`/companies/${c.id}`}
                        onClick={() => setSearchOpen(false)}
                        className="block rounded-[8px] px-2.5 py-1.5 hover:bg-[var(--surface-subtle)]"
                      >
                        {c.name} {c.domain ? <span className="text-xs text-[var(--text-secondary)]">({c.domain})</span> : null}
                      </Link>
                    ))}
                  </div>
                ) : null}

                {searchResults.contacts.length > 0 ? (
                  <div>
                    <p className="mb-1 text-xs font-semibold text-[var(--text-muted)] uppercase">
                      Contacts
                    </p>
                    {searchResults.contacts.map((c) => (
                      <Link
                        key={c.id}
                        href={`/contacts/${c.id}`}
                        onClick={() => setSearchOpen(false)}
                        className="block rounded-[8px] px-2.5 py-1.5 hover:bg-[var(--surface-subtle)]"
                      >
                        {c.firstName} {c.lastName ?? ""}{" "}
                        {c.phone || c.email ? (
                          <span className="text-xs text-[var(--text-secondary)]">
                            · {c.phone ?? c.email}
                          </span>
                        ) : null}
                      </Link>
                    ))}
                  </div>
                ) : null}

                {searchResults.leads.length > 0 ? (
                  <div>
                    <p className="mb-1 text-xs font-semibold text-[var(--text-muted)] uppercase">
                      Leads
                    </p>
                    {searchResults.leads.map((l) => (
                      <Link
                        key={l.id}
                        href={`/leads/${l.id}`}
                        onClick={() => setSearchOpen(false)}
                        className="flex items-center justify-between rounded-[8px] px-2.5 py-1.5 hover:bg-[var(--surface-subtle)]"
                      >
                        <span>{l.company.name}</span>
                        <StatusChip label={l.status} tone="info" />
                      </Link>
                    ))}
                  </div>
                ) : null}

                {searchResults.deals && searchResults.deals.length > 0 ? (
                  <div>
                    <p className="mb-1 text-xs font-semibold text-[var(--text-muted)] uppercase">
                      Deals
                    </p>
                    {searchResults.deals.map((d) => (
                      <Link
                        key={d.id}
                        href={`/deals/${d.id}`}
                        onClick={() => setSearchOpen(false)}
                        className="flex items-center justify-between rounded-[8px] px-2.5 py-1.5 hover:bg-[var(--surface-subtle)]"
                      >
                        <span>{d.name}</span>
                        <StatusChip label={d.status} tone="neutral" />
                      </Link>
                    ))}
                  </div>
                ) : null}

                {searchResults.proposals && searchResults.proposals.length > 0 ? (
                  <div>
                    <p className="mb-1 text-xs font-semibold text-[var(--text-muted)] uppercase">
                      Proposals
                    </p>
                    {searchResults.proposals.map((p) => (
                      <Link
                        key={p.id}
                        href={`/proposals/${p.id}`}
                        onClick={() => setSearchOpen(false)}
                        className="flex items-center justify-between rounded-[8px] px-2.5 py-1.5 hover:bg-[var(--surface-subtle)]"
                      >
                        <span>{p.proposalNumber} · {p.title}</span>
                        <StatusChip label={p.status} tone="info" />
                      </Link>
                    ))}
                  </div>
                ) : null}

                {searchResults.companies.length === 0 &&
                searchResults.contacts.length === 0 &&
                searchResults.leads.length === 0 &&
                (searchResults.deals?.length ?? 0) === 0 &&
                (searchResults.proposals?.length ?? 0) === 0 ? (
                  <p className="text-xs text-[var(--text-secondary)]">No matching records found.</p>
                ) : null}
              </div>
            ) : (
              <p className="text-xs text-[var(--text-secondary)]">
                Type at least 2 characters to search across your workspace.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
