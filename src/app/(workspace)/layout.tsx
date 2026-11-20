import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getOrgContext } from "@/lib/org-context";
import { AppShell } from "@/components/layout/app-shell";
import { Skeleton } from "@/components/ui/skeleton";

async function WorkspaceShellLoader({ children }: { children: ReactNode }) {
  await connection();
  const ctx = await getOrgContext();
  if (!ctx) {
    redirect("/login");
  }

  return (
    <AppShell
      user={{
        id: ctx.user.id,
        name: ctx.user.name,
        email: ctx.user.email,
        roleKey: ctx.roleKey,
        roleName: ctx.roleName,
        permissions: Array.from(ctx.permissions),
        organizationName: ctx.organization.name,
      }}
    >
      {children}
    </AppShell>
  );
}

function ShellFallback() {
  return (
    <div className="flex min-h-screen bg-[var(--surface-subtle)] p-6">
      <div className="mx-auto w-full max-w-5xl space-y-4">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    </div>
  );
}

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<ShellFallback />}>
      <WorkspaceShellLoader>{children}</WorkspaceShellLoader>
    </Suspense>
  );
}
