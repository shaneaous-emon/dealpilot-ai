import * as React from "react";
import { cn } from "@/lib/utils";

export type ChipTone = "neutral" | "success" | "warning" | "danger" | "info";

const toneStyles: Record<ChipTone, string> = {
  neutral: "bg-[var(--surface-sunken)] text-[var(--text-secondary)] border-[var(--border)]",
  success: "bg-[var(--success-bg)] text-[var(--success)] border-green-200",
  warning: "bg-[var(--warning-bg)] text-[var(--warning)] border-amber-200",
  danger: "bg-[var(--danger-bg)] text-[var(--danger)] border-red-200",
  info: "bg-[var(--info-bg)] text-[var(--info)] border-blue-200",
};

export function StatusChip({
  label,
  tone = "neutral",
  className,
}: {
  label: string;
  tone?: ChipTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        toneStyles[tone],
        className,
      )}
    >
      {label}
    </span>
  );
}
