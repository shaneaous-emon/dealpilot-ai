import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DbStatus } from "./db-status";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 px-6 py-16">
      <div>
        <p className="text-xs font-medium tracking-wide text-[var(--text-secondary)] uppercase">
          AI Sales Operating System
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
          DealPilot AI
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          Your AI Sales Operating System — research smarter, follow up faster, close better.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Link href="/login">
          <Button>
            Sign in to workspace
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
        <Link href="/dashboard">
          <Button variant="outline">Open Dashboard</Button>
        </Link>
      </div>

      <section className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
        <h2 className="text-sm font-medium text-[var(--text-primary)]">System status</h2>
        <ul className="mt-3 space-y-2 text-sm">
          <li className="flex items-center justify-between">
            <span className="text-[var(--text-secondary)]">Application</span>
            <span className="font-medium text-[var(--success)]">Running</span>
          </li>
          <li className="flex items-center justify-between" data-testid="db-status">
            <span className="text-[var(--text-secondary)]">Database (MySQL)</span>
            <Suspense fallback={<span className="text-[var(--text-muted)]">Checking…</span>}>
              <DbStatus />
            </Suspense>
          </li>
        </ul>
      </section>
    </main>
  );
}
