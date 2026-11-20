import { Suspense } from "react";
import { DbStatus } from "./db-status";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 px-6 py-16">
      <div>
        <p className="text-sm font-medium tracking-wide text-neutral-500 uppercase">Phase 0 · Setup</p>
        <h1 className="mt-2 text-3xl font-semibold text-neutral-900">DealPilot AI</h1>
        <p className="mt-2 text-neutral-600">
          Your AI Sales Operating System — research smarter, follow up faster, close better.
        </p>
      </div>
      <section className="rounded-xl border border-neutral-200 bg-white p-5">
        <h2 className="text-sm font-medium text-neutral-900">System status</h2>
        <ul className="mt-3 space-y-2 text-sm">
          <li className="flex items-center justify-between">
            <span className="text-neutral-600">Application</span>
            <span className="font-medium text-green-700">Running</span>
          </li>
          <li className="flex items-center justify-between" data-testid="db-status">
            <span className="text-neutral-600">Database (MySQL)</span>
            <Suspense fallback={<span className="text-neutral-400">Checking…</span>}>
              <DbStatus />
            </Suspense>
          </li>
        </ul>
      </section>
      <p className="text-xs text-neutral-500">
        Next: Phase 1 — login, workspace, roles and the app shell. See docs/PROGRESS.md.
      </p>
    </main>
  );
}
