"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Copy, Check, Loader2 } from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { fetchDevResetLinkAction } from "@/modules/auth/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [email, setEmail] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);
  const [devLink, setDevLink] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  async function handleRequestReset(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setDevLink(null);
    setLoading(true);

    try {
      const normalized = email.trim().toLowerCase();
      const res = await authClient.requestPasswordReset({
        email: normalized,
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (res.error) {
        setError(res.error.message || "Could not process reset request.");
        setLoading(false);
        return;
      }

      setSuccess("If an account exists for that email, a password reset link has been generated.");
      const devRes = await fetchDevResetLinkAction(normalized);
      if (devRes.ok && devRes.data.url) {
        setDevLink(devRes.data.url);
      }
    } catch {
      setError("Could not process reset request. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResetWithToken(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const res = await authClient.resetPassword({
        newPassword,
        token: token!,
      });
      if (res.error) {
        setError(res.error.message || "Invalid or expired reset token.");
        setLoading(false);
        return;
      }
      setSuccess("Password updated successfully. Redirecting to sign in…");
      setTimeout(() => router.push("/login"), 1200);
    } catch {
      setError("Could not reset password. Please request a new link.");
      setLoading(false);
    }
  }

  if (token) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Set a new password</CardTitle>
          <CardDescription>Choose a strong password of at least 8 characters.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleResetWithToken} className="space-y-4">
            {error ? (
              <div
                role="alert"
                className="rounded-[8px] border border-red-200 bg-[var(--danger-bg)] px-3 py-2.5 text-sm text-[var(--danger)]"
              >
                {error}
              </div>
            ) : null}
            {success ? (
              <div className="rounded-[8px] border border-green-200 bg-[var(--success-bg)] px-3 py-2.5 text-sm text-[var(--success)]">
                {success}
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="newPassword">New password</Label>
              <Input
                id="newPassword"
                type="password"
                minLength={8}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={loading}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirmPassword">Confirm new password</Label>
              <Input
                id="confirmPassword"
                type="password"
                minLength={8}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={loading}
              />
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Update password"}
            </Button>
          </form>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Reset your password</CardTitle>
        <CardDescription>Enter your work email and we will prepare a reset link.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleRequestReset} className="space-y-4">
          {error ? (
            <div
              role="alert"
              className="rounded-[8px] border border-red-200 bg-[var(--danger-bg)] px-3 py-2.5 text-sm text-[var(--danger)]"
            >
              {error}
            </div>
          ) : null}
          {success ? (
            <div className="rounded-[8px] border border-green-200 bg-[var(--success-bg)] px-3 py-2.5 text-sm text-[var(--success)]">
              {success}
            </div>
          ) : null}

          {devLink ? (
            <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface-subtle)] p-3 text-xs">
              <p className="font-medium text-[var(--text-primary)]">
                Local dev reset link (no SMTP configured):
              </p>
              <div className="mt-2 flex items-center gap-2">
                <Input readOnly value={devLink} className="h-8 text-xs" />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard.writeText(devLink);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  }}
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                </Button>
              </div>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="email">Work email</Label>
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              disabled={loading}
            />
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Send reset link"}
          </Button>

          <div className="text-center">
            <Link
              href="/login"
              className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
            >
              Back to sign in
            </Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
