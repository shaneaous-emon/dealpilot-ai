"use client";

import * as React from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function WorkspaceError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-6 py-16 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--danger-bg)] text-[var(--danger)]">
        <AlertTriangle className="h-6 w-6" />
      </div>
      <h2 className="text-base font-semibold text-[var(--text-primary)]">
        Something went wrong
      </h2>
      <p className="mt-1 max-w-md text-sm text-[var(--text-secondary)]">
        {error.message || "An unexpected error occurred while loading this page."}
      </p>
      <div className="mt-5">
        <Button onClick={reset}>Try again</Button>
      </div>
    </div>
  );
}
