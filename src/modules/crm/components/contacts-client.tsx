"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Contact2, Loader2, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { createContactAction } from "@/modules/crm/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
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
import { EmptyState } from "@/components/shared/empty-state";

export interface ContactRowItem {
  id: string;
  fullName: string;
  designation: string | null;
  email: string | null;
  phone: string | null;
  company: { id: string; name: string } | null;
}

export function ContactsClient({
  contacts,
  companies,
  canWrite,
}: {
  contacts: ContactRowItem[];
  companies: { id: string; name: string }[];
  canWrite: boolean;
}) {
  const router = useRouter();
  const [q, setQ] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [firstName, setFirstName] = React.useState("");
  const [lastName, setLastName] = React.useState("");
  const [designation, setDesignation] = React.useState("");
  const [companyId, setCompanyId] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const filtered = React.useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return contacts;
    return contacts.filter(
      (c) =>
        c.fullName.toLowerCase().includes(term) ||
        (c.email?.toLowerCase().includes(term) ?? false) ||
        (c.phone?.toLowerCase().includes(term) ?? false) ||
        (c.company?.name.toLowerCase().includes(term) ?? false),
    );
  }, [contacts, q]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await createContactAction({
      firstName,
      lastName: lastName || null,
      designation: designation || null,
      companyId: companyId || null,
      phone: phone || null,
      email: email || null,
    });
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Contact created");
    setFirstName("");
    setLastName("");
    setDesignation("");
    setCompanyId("");
    setPhone("");
    setEmail("");
    setOpen(false);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-xs flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search contacts…"
            className="pl-9"
          />
        </div>

        {canWrite ? (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="h-4 w-4" />
                New Contact
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Contact</DialogTitle>
                <DialogDescription>Phone numbers are automatically normalized to +880.</DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreate} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="ct-fn">First name *</Label>
                    <Input
                      id="ct-fn"
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="ct-ln">Last name</Label>
                    <Input
                      id="ct-ln"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="ct-des">Designation</Label>
                    <Input
                      id="ct-des"
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                      placeholder="e.g. Head of Marketing"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="ct-co">Company</Label>
                    <Select
                      id="ct-co"
                      value={companyId}
                      onChange={(e) => setCompanyId(e.target.value)}
                    >
                      <option value="">None</option>
                      {companies.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="ct-ph">Phone</Label>
                    <Input
                      id="ct-ph"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="017XXXXXXXX"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="ct-em">Email</Label>
                    <Input
                      id="ct-em"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={saving}>
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create Contact"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        ) : null}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Contact2 className="h-5 w-5" />}
          title="No contacts found"
          description="Add decision makers and stakeholders linked to your companies."
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Email</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <Link href={`/contacts/${c.id}`} className="font-medium hover:underline">
                        {c.fullName}
                      </Link>
                      {c.designation ? (
                        <div className="text-xs text-[var(--text-secondary)]">{c.designation}</div>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      {c.company ? (
                        <Link href={`/companies/${c.company.id}`} className="text-sm hover:underline">
                          {c.company.name}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="text-xs">{c.phone ?? "—"}</TableCell>
                    <TableCell className="text-xs text-[var(--text-secondary)]">
                      {c.email ?? "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
