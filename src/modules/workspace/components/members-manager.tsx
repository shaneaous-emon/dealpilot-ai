"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Loader2, RefreshCw, UserPlus, XCircle } from "lucide-react";
import { toast } from "sonner";
import {
  changeMemberRoleAction,
  deactivateMemberAction,
  inviteMemberAction,
  reactivateMemberAction,
  resendInvitationAction,
  revokeInvitationAction,
} from "@/modules/workspace/actions";
import type { RoleKey } from "@/lib/permissions/catalogue";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusChip } from "@/components/shared/status-chip";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";

export interface MemberItem {
  id: string;
  status: string;
  joinedAt: string | null;
  user: {
    id: string;
    name: string;
    email: string;
  };
  role: {
    id: string;
    key: string;
    name: string;
  };
}

export interface InvitationItem {
  id: string;
  email: string;
  roleName: string;
  expiresAt: string;
  acceptedAt: string | null;
  revokedAt: string | null;
  invitedByName: string;
}

export interface RoleOption {
  key: string;
  name: string;
}

export function MembersManager({
  members,
  invitations,
  roles,
  currentUserId,
  canInvite,
  canManage,
  isOwner,
}: {
  members: MemberItem[];
  invitations: InvitationItem[];
  roles: RoleOption[];
  currentUserId: string;
  canInvite: boolean;
  canManage: boolean;
  isOwner: boolean;
}) {
  const router = useRouter();
  const [inviteOpen, setInviteOpen] = React.useState(false);
  const [inviteEmail, setInviteEmail] = React.useState("");
  const [inviteRole, setInviteRole] = React.useState<RoleKey>("bd_executive");
  const [inviting, setInviting] = React.useState(false);
  const [generatedLink, setGeneratedLink] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);

  const [deactivateTarget, setDeactivateTarget] = React.useState<MemberItem | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const assignableRoles = React.useMemo(
    () => roles.filter((r) => isOwner || r.key !== "owner"),
    [roles, isOwner],
  );

  async function handleInviteSubmit(e: React.FormEvent) {
    e.preventDefault();
    setInviting(true);
    setGeneratedLink(null);

    const res = await inviteMemberAction({
      email: inviteEmail.trim().toLowerCase(),
      roleKey: inviteRole,
    });

    setInviting(false);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }

    setGeneratedLink(res.data.inviteUrl);
    setInviteEmail("");
    toast.success(`Invitation created for ${res.data.email}`);
    router.refresh();
  }

  async function handleRoleChange(memberId: string, roleKey: RoleKey) {
    setBusyId(memberId);
    const res = await changeMemberRoleAction({ memberId, roleKey });
    setBusyId(null);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Member role updated");
    router.refresh();
  }

  async function handleDeactivateConfirm() {
    if (!deactivateTarget) return;
    setBusyId(deactivateTarget.id);
    const res = await deactivateMemberAction(deactivateTarget.id);
    setBusyId(null);
    setDeactivateTarget(null);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success(`${deactivateTarget.user.name} has been deactivated`);
    router.refresh();
  }

  async function handleReactivate(memberId: string) {
    setBusyId(memberId);
    const res = await reactivateMemberAction(memberId);
    setBusyId(null);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Member reactivated");
    router.refresh();
  }

  async function handleResend(invitationId: string) {
    setBusyId(invitationId);
    const res = await resendInvitationAction(invitationId);
    setBusyId(null);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    setGeneratedLink(res.data.inviteUrl);
    setInviteOpen(true);
    toast.success("New invitation link generated");
    router.refresh();
  }

  async function handleRevoke(invitationId: string) {
    setBusyId(invitationId);
    const res = await revokeInvitationAction(invitationId);
    setBusyId(null);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Invitation revoked");
    router.refresh();
  }

  function copyLink(url: string) {
    navigator.clipboard.writeText(url);
    setCopied(true);
    toast.success("Invite link copied to clipboard");
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="space-y-6">
      {/* Header action bar for invite */}
      {canInvite ? (
        <div className="flex justify-end">
          <Dialog
            open={inviteOpen}
            onOpenChange={(open) => {
              setInviteOpen(open);
              if (!open) setGeneratedLink(null);
            }}
          >
            <DialogTrigger asChild>
              <Button>
                <UserPlus className="h-4 w-4" />
                Invite member
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Invite a team member</DialogTitle>
                <DialogDescription>
                  Generate a single-use invite link valid for 7 days. Copy and send it via WhatsApp
                  or Email.
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleInviteSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="inv-email">Work email</Label>
                  <Input
                    id="inv-email"
                    type="email"
                    required
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="teammate@dcastalia.com"
                    disabled={inviting}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="inv-role">Role</Label>
                  <Select
                    id="inv-role"
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as RoleKey)}
                    disabled={inviting}
                  >
                    {assignableRoles.map((r) => (
                      <option key={r.key} value={r.key}>
                        {r.name}
                      </option>
                    ))}
                  </Select>
                </div>

                {generatedLink ? (
                  <div className="rounded-[8px] border border-green-200 bg-[var(--success-bg)] p-3">
                    <p className="text-xs font-medium text-[var(--success)]">
                      Invitation link ready — share this directly with your teammate:
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <Input
                        readOnly
                        value={generatedLink}
                        data-testid="generated-invite-url"
                        className="h-8 bg-white text-xs"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => copyLink(generatedLink)}
                      >
                        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      </Button>
                    </div>
                  </div>
                ) : null}

                <DialogFooter>
                  <Button type="submit" disabled={inviting}>
                    {inviting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Creating…
                      </>
                    ) : (
                      "Create invite link"
                    )}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      ) : null}

      {/* Members Table */}
      <Card>
        <CardHeader>
          <CardTitle>Team Members ({members.length})</CardTitle>
          <CardDescription>People with access to this workspace.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Member</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                {canManage ? <TableHead className="text-right">Actions</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>
                    <div className="font-medium text-[var(--text-primary)]">
                      {m.user.name}
                      {m.user.id === currentUserId ? (
                        <span className="ml-1.5 text-xs text-[var(--text-muted)]">(you)</span>
                      ) : null}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">{m.user.email}</div>
                  </TableCell>
                  <TableCell>
                    {canManage && m.status === "active" ? (
                      <Select
                        aria-label={`Role for ${m.user.email}`}
                        value={m.role.key}
                        disabled={busyId === m.id}
                        onChange={(e) => handleRoleChange(m.id, e.target.value as RoleKey)}
                        className="h-8 w-48 text-xs"
                      >
                        {assignableRoles.map((r) => (
                          <option key={r.key} value={r.key}>
                            {r.name}
                          </option>
                        ))}
                      </Select>
                    ) : (
                      <span className="text-sm">{m.role.name}</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <StatusChip
                      label={m.status === "active" ? "Active" : "Deactivated"}
                      tone={m.status === "active" ? "success" : "danger"}
                    />
                  </TableCell>
                  {canManage ? (
                    <TableCell className="text-right">
                      {m.status === "active" ? (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busyId === m.id}
                          onClick={() => setDeactivateTarget(m)}
                        >
                          Deactivate
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busyId === m.id}
                          onClick={() => handleReactivate(m.id)}
                        >
                          Reactivate
                        </Button>
                      )}
                    </TableCell>
                  ) : null}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Invitations Table */}
      <Card>
        <CardHeader>
          <CardTitle>Invitations</CardTitle>
          <CardDescription>Pending, accepted and revoked workspace invitations.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {invitations.length === 0 ? (
            <div className="p-5">
              <EmptyState
                title="No invitations yet"
                description="Use the Invite member button above to add teammates to your workspace."
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Expires</TableHead>
                  {canInvite ? <TableHead className="text-right">Actions</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {invitations.map((inv) => {
                  const isAccepted = Boolean(inv.acceptedAt);
                  const isRevoked = Boolean(inv.revokedAt);
                  const isExpired = !isAccepted && !isRevoked && new Date(inv.expiresAt) <= new Date();
                  const statusLabel = isAccepted
                    ? "Accepted"
                    : isRevoked
                      ? "Revoked"
                      : isExpired
                        ? "Expired"
                        : "Pending";
                  const statusTone = isAccepted
                    ? "success"
                    : isRevoked || isExpired
                      ? "danger"
                      : "warning";

                  return (
                    <TableRow key={inv.id}>
                      <TableCell className="font-medium">{inv.email}</TableCell>
                      <TableCell>{inv.roleName}</TableCell>
                      <TableCell>
                        <StatusChip label={statusLabel} tone={statusTone} />
                      </TableCell>
                      <TableCell className="text-xs text-[var(--text-secondary)]">
                        {inv.expiresAt}
                      </TableCell>
                      {canInvite ? (
                        <TableCell className="text-right">
                          {!isAccepted ? (
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={busyId === inv.id}
                                onClick={() => handleResend(inv.id)}
                                title="Generate new link"
                              >
                                <RefreshCw className="h-3.5 w-3.5" />
                                Resend
                              </Button>
                              {!isRevoked ? (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  disabled={busyId === inv.id}
                                  onClick={() => handleRevoke(inv.id)}
                                  className="text-[var(--danger)] hover:text-[var(--danger)]"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  Revoke
                                </Button>
                              ) : null}
                            </div>
                          ) : null}
                        </TableCell>
                      ) : null}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(deactivateTarget)}
        onOpenChange={(open) => {
          if (!open) setDeactivateTarget(null);
        }}
        title="Deactivate member?"
        description={
          deactivateTarget
            ? `${deactivateTarget.user.name} (${deactivateTarget.user.email}) will immediately lose access to this workspace. Their historical CRM records will be preserved.`
            : ""
        }
        confirmLabel="Deactivate member"
        destructive
        loading={Boolean(deactivateTarget && busyId === deactivateTarget.id)}
        onConfirm={handleDeactivateConfirm}
      />
    </div>
  );
}
