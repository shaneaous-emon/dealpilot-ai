import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { connection } from "next/server";
import { AlertCircle } from "lucide-react";
import { getInvitationPreview } from "@/modules/workspace/service";
import { AcceptInviteForm } from "@/modules/auth/components/accept-invite-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Accept invitation",
};

async function InviteLoader({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const preview = await getInvitationPreview(token);

  if (preview.status !== "valid") {
    const messages: Record<typeof preview.status, { title: string; body: string }> = {
      not_found: {
        title: "Invalid invitation link",
        body: "This invitation link could not be found. Check that you copied the full URL.",
      },
      expired: {
        title: "Invitation expired",
        body: "This invitation has expired. Ask your Workspace Owner to resend a fresh link.",
      },
      revoked: {
        title: "Invitation revoked",
        body: "This invitation is no longer active. Contact your Workspace Owner if you still need access.",
      },
      accepted: {
        title: "Invitation already accepted",
        body: "This invitation has already been used. You can sign in directly with your email and password.",
      },
    };
    const msg = messages[preview.status];

    return (
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2 text-[var(--danger)]">
            <AlertCircle className="h-5 w-5" />
            <CardTitle>{msg.title}</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">{msg.body}</p>
          <Link href="/login" className="block">
            <Button variant="outline" className="w-full">
              Go to sign in
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <AcceptInviteForm
      token={token}
      email={preview.email}
      organizationName={preview.organizationName}
      roleName={preview.roleName}
      hasExistingAccount={preview.hasExistingAccount}
    />
  );
}

export default function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-80 w-full rounded-[12px]" />}>
      <InviteLoader params={params} />
    </Suspense>
  );
}
