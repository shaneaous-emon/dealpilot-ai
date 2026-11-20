import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export function PermissionDenied({
  title = "Access denied",
  description = "You do not have permission to view this page. Contact your Workspace Owner if you think this is a mistake.",
}: {
  title?: string;
  description?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-6 py-16 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--danger-bg)] text-[var(--danger)]">
        <ShieldAlert className="h-6 w-6" />
      </div>
      <h2 className="text-base font-semibold text-[var(--text-primary)]">{title}</h2>
      <p className="mt-1 max-w-md text-sm text-[var(--text-secondary)]">{description}</p>
      <div className="mt-5">
        <Link href="/dashboard">
          <Button variant="outline">Back to Dashboard</Button>
        </Link>
      </div>
    </div>
  );
}
