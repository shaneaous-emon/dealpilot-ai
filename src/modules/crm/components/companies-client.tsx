"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, Loader2, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { createCompanyAction } from "@/modules/crm/actions";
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

export interface CompanyRowItem {
  id: string;
  name: string;
  website: string | null;
  domain: string | null;
  city: string | null;
  phone: string | null;
  industryName: string | null;
  ownerName: string | null;
  contactsCount: number;
  leadsCount: number;
}

export function CompaniesClient({
  companies,
  industries,
  canWrite,
}: {
  companies: CompanyRowItem[];
  industries: { id: string; name: string }[];
  canWrite: boolean;
}) {
  const router = useRouter();
  const [q, setQ] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [website, setWebsite] = React.useState("");
  const [industryId, setIndustryId] = React.useState("");
  const [city, setCity] = React.useState("Dhaka");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const filtered = React.useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return companies;
    return companies.filter(
      (c) =>
        c.name.toLowerCase().includes(term) ||
        (c.domain?.toLowerCase().includes(term) ?? false) ||
        (c.city?.toLowerCase().includes(term) ?? false),
    );
  }, [companies, q]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await createCompanyAction({
      name,
      website: website || null,
      industryId: industryId || null,
      city: city || null,
      phone: phone || null,
      email: email || null,
    });
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success(`Company "${res.data.name}" created`);
    setName("");
    setWebsite("");
    setIndustryId("");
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
            placeholder="Search companies…"
            className="pl-9"
          />
        </div>

        {canWrite ? (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="h-4 w-4" />
                New Company
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Company</DialogTitle>
                <DialogDescription>Create an organization record in your CRM.</DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreate} className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="co-name">Company name *</Label>
                  <Input
                    id="co-name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="co-web">Website</Label>
                    <Input
                      id="co-web"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      placeholder="https://..."
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="co-ind">Industry</Label>
                    <Select
                      id="co-ind"
                      value={industryId}
                      onChange={(e) => setIndustryId(e.target.value)}
                    >
                      <option value="">Select…</option>
                      {industries.map((ind) => (
                        <option key={ind.id} value={ind.id}>
                          {ind.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="co-city">City</Label>
                    <Input id="co-city" value={city} onChange={(e) => setCity(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="co-phone">Phone</Label>
                    <Input id="co-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="co-email">Email</Label>
                  <Input
                    id="co-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={saving}>
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create Company"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        ) : null}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-5 w-5" />}
          title="No companies found"
          description="Companies are created automatically when you add leads or import CSVs."
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Company</TableHead>
                  <TableHead>Industry</TableHead>
                  <TableHead>City</TableHead>
                  <TableHead>Contacts</TableHead>
                  <TableHead>Leads</TableHead>
                  <TableHead>Owner</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <Link href={`/companies/${c.id}`} className="font-medium hover:underline">
                        {c.name}
                      </Link>
                      {c.domain ? (
                        <div className="text-xs text-[var(--text-secondary)]">{c.domain}</div>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-xs">{c.industryName ?? "—"}</TableCell>
                    <TableCell className="text-xs text-[var(--text-secondary)]">
                      {c.city ?? "—"}
                    </TableCell>
                    <TableCell className="text-xs">{c.contactsCount}</TableCell>
                    <TableCell className="text-xs">{c.leadsCount}</TableCell>
                    <TableCell className="text-xs text-[var(--text-secondary)]">
                      {c.ownerName ?? "—"}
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
