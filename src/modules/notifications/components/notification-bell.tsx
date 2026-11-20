"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { markAllNotificationsReadAction } from "@/modules/notifications/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export interface NotificationItem {
  id: string;
  title: string;
  body: string | null;
  actionUrl: string | null;
  readAt: string | null;
  createdAtLabel: string;
}

export function NotificationBell({
  items,
  unreadCount,
}: {
  items: NotificationItem[];
  unreadCount: number;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);

  async function handleMarkAllRead() {
    await markAllNotificationsReadAction();
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="relative px-2.5"
          aria-label="Notifications"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 ? (
            <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--danger)] px-1 text-[10px] font-bold text-white">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          ) : null}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center justify-between pr-6">
            <DialogTitle>Notifications ({unreadCount} unread)</DialogTitle>
            {unreadCount > 0 ? (
              <Button type="button" variant="ghost" size="sm" onClick={handleMarkAllRead}>
                <CheckCheck className="h-4 w-4" />
                Mark all read
              </Button>
            ) : null}
          </div>
        </DialogHeader>

        <div className="max-h-80 space-y-2 overflow-y-auto">
          {items.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--text-secondary)]">
              You are all caught up.
            </p>
          ) : (
            items.map((n) => (
              <div
                key={n.id}
                className={`rounded-[8px] border p-3 text-sm ${
                  n.readAt
                    ? "border-[var(--border)] bg-[var(--surface)]"
                    : "border-[var(--border-strong)] bg-[var(--surface-subtle)]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium text-[var(--text-primary)]">{n.title}</p>
                  <span className="shrink-0 text-[10px] text-[var(--text-muted)]">
                    {n.createdAtLabel}
                  </span>
                </div>
                {n.body ? (
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">{n.body}</p>
                ) : null}
                {n.actionUrl ? (
                  <Link
                    href={n.actionUrl}
                    onClick={() => setOpen(false)}
                    className="mt-1.5 inline-block text-xs font-medium text-[var(--info)] hover:underline"
                  >
                    Open →
                  </Link>
                ) : null}
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
