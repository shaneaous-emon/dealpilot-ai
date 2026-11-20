"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  LayoutDashboard,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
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
  requiredPermission?: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  {
    label: "Workspace",
    href: "/settings/workspace",
    icon: Building2,
    requiredPermission: "workspace.manage",
  },
  {
    label: "Members & Roles",
    href: "/settings/members",
    icon: Users,
    requiredPermission: "members.invite",
  },
  {
    label: "Audit Log",
    href: "/settings/audit",
    icon: ShieldCheck,
    requiredPermission: "audit.read",
  },
  {
    label: "Setup",
    href: "/setup",
    icon: SlidersHorizontal,
    requiredPermission: "workspace.manage",
  },
];

export function AppShell({
  user,
  children,
}: {
  user: ShellUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);

  const permissionSet = React.useMemo(() => new Set(user.permissions), [user.permissions]);
  const visibleItems = React.useMemo(
    () =>
      NAV_ITEMS.filter(
        (item) => !item.requiredPermission || permissionSet.has(item.requiredPermission),
      ),
    [permissionSet],
  );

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

        <nav className="flex-1 space-y-1 p-2" aria-label="Primary navigation">
          {visibleItems.map((item) => {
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
            className={cn("w-full justify-start text-[var(--text-secondary)]", collapsed && "justify-center px-0")}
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
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden text-xs text-[var(--text-secondary)] sm:inline">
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
        {visibleItems.slice(0, 4).map((item) => {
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
    </div>
  );
}
