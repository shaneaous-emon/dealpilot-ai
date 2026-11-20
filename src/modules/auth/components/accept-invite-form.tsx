"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { acceptInvitationAction } from "@/modules/workspace/actions";
import { authClient } from "@/lib/auth/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusChip } from "@/components/shared/status-chip";

export function AcceptInviteForm({
  token,
  email,
  organizationName,
  roleName,
  hasExistingAccount,
}: {
  token: string;
  email: string;
  organizationName: string;
  roleName: string;
  hasExistingAccount: boolean;
}) {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const res = await acceptInvitationAction({
      token,
      name: hasExistingAccount ? name || "Member" : name,
      password,
    });

    if (!res.ok) {
      setError(res.error.message);
      setLoading(false);
      return;
    }

    // Automatically sign in the newly onboarded member
    const signIn = await authClient.signIn.email({
      email,
      password,
    });

    if (signIn.error) {
      toast.success(`Joined ${organizationName}. Please sign in with your password.`);
      router.push(`/login?email=${encodeURIComponent(email)}`);
      return;
    }

    toast.success(`Welcome to ${organizationName}!`);
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle>Join {organizationName}</CardTitle>
          <StatusChip label={roleName} tone="info" />
        </div>
        <CardDescription>
          You have been invited as <strong>{email}</strong>.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error ? (
            <div
              role="alert"
              className="rounded-[8px] border border-red-200 bg-[var(--danger-bg)] px-3 py-2.5 text-sm text-[var(--danger)]"
            >
              {error}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="invite-email">Email</Label>
            <Input id="invite-email" value={email} readOnly disabled />
          </div>

          {!hasExistingAccount ? (
            <div className="space-y-1.5">
              <Label htmlFor="name">Full name</Label>
              <Input
                id="name"
                name="name"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                disabled={loading}
              />
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="password">
              {hasExistingAccount ? "Confirm password" : "Create password"}
            </Label>
            <Input
              id="password"
              name="password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              disabled={loading}
            />
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Joining workspace…
              </>
            ) : (
              "Accept invitation & continue"
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
