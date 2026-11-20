import type { ReactNode } from "react";
import Link from "next/link";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--surface-subtle)] px-4 py-10">
      <div className="mb-6 text-center">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight text-[var(--text-primary)]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[var(--primary)] text-xs font-bold text-white">
            DP
          </span>
          DealPilot AI
        </Link>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          AI Sales Operating System
        </p>
      </div>
      <div className="w-full max-w-md">{children}</div>
      <p className="mt-8 text-center text-xs text-[var(--text-muted)]">
        Invitation-only workspace · Contact your Workspace Owner for access
      </p>
    </div>
  );
}
