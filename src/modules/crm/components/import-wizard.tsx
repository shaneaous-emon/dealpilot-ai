"use client";

import * as React from "react";
import Link from "next/link";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import { CheckCircle2, Download, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { commitLeadImportAction } from "@/modules/crm/actions";
import type { ImportLeadRow } from "@/modules/crm/schemas";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const TARGET_FIELDS: { key: keyof ImportLeadRow; label: string; required?: boolean; hints: string[] }[] = [
  { key: "companyName", label: "Company Name", required: true, hints: ["company", "organization", "client", "business", "firm"] },
  { key: "website", label: "Website", hints: ["website", "url", "domain", "site"] },
  { key: "industry", label: "Industry", hints: ["industry", "sector", "category"] },
  { key: "contactName", label: "Contact Name", hints: ["contact", "person", "name", "poc"] },
  { key: "designation", label: "Designation", hints: ["designation", "title", "role", "position"] },
  { key: "phone", label: "Phone / Mobile", hints: ["phone", "mobile", "whatsapp", "cell", "number"] },
  { key: "email", label: "Email", hints: ["email", "mail"] },
  { key: "source", label: "Lead Source", hints: ["source", "channel"] },
  { key: "status", label: "Status", hints: ["status", "stage"] },
  { key: "estimatedValue", label: "Estimated Value", hints: ["value", "budget", "amount", "deal"] },
  { key: "notes", label: "Notes", hints: ["note", "remark", "comment", "summary"] },
];

function autoDetectMapping(headers: string[]): Record<keyof ImportLeadRow, string> {
  const map = {} as Record<keyof ImportLeadRow, string>;
  for (const field of TARGET_FIELDS) {
    const match = headers.find((h) => {
      const lower = h.toLowerCase();
      return field.hints.some((hint) => lower.includes(hint));
    });
    map[field.key] = match ?? "";
  }
  return map;
}

export function ImportWizard() {
  const [filename, setFilename] = React.useState("");
  const [headers, setHeaders] = React.useState<string[]>([]);
  const [rawRows, setRawRows] = React.useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = React.useState<Record<keyof ImportLeadRow, string>>(
    () => ({} as Record<keyof ImportLeadRow, string>),
  );
  const [importing, setImporting] = React.useState(false);
  const [result, setResult] = React.useState<{
    createdRows: number;
    skippedRows: number;
    errors: { row: number; message: string }[];
  } | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setResult(null);
    setFilename(file.name);

    const ext = file.name.toLowerCase().split(".").pop();
    if (ext === "csv") {
      Papa.parse<Record<string, string>>(file, {
        header: true,
        skipEmptyLines: true,
        complete: (parsed) => {
          const cols = parsed.meta.fields ?? [];
          setHeaders(cols);
          setRawRows(parsed.data);
          setMapping(autoDetectMapping(cols));
        },
        error: () => toast.error("Failed to parse CSV file"),
      });
    } else if (ext === "xlsx" || ext === "xls") {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const sheet = wb.Sheets[wb.SheetNames[0]!];
      const json = XLSX.utils.sheet_to_json<Record<string, string>>(sheet!, { defval: "" });
      const cols = json.length > 0 ? Object.keys(json[0]!) : [];
      setHeaders(cols);
      setRawRows(json);
      setMapping(autoDetectMapping(cols));
    } else {
      toast.error("Please upload a .csv or .xlsx file");
    }
  }

  async function handleCommit() {
    if (!mapping.companyName) {
      toast.error("Please map the Company Name column first.");
      return;
    }
    setImporting(true);
    const mappedRows: ImportLeadRow[] = rawRows.map((row) => ({
      companyName: String(row[mapping.companyName] ?? "").trim(),
      website: mapping.website ? String(row[mapping.website] ?? "").trim() : "",
      industry: mapping.industry ? String(row[mapping.industry] ?? "").trim() : "",
      contactName: mapping.contactName ? String(row[mapping.contactName] ?? "").trim() : "",
      designation: mapping.designation ? String(row[mapping.designation] ?? "").trim() : "",
      phone: mapping.phone ? String(row[mapping.phone] ?? "").trim() : "",
      email: mapping.email ? String(row[mapping.email] ?? "").trim() : "",
      source: mapping.source ? String(row[mapping.source] ?? "").trim() : "",
      status: mapping.status ? String(row[mapping.status] ?? "").trim() : "new",
      estimatedValue: mapping.estimatedValue ? String(row[mapping.estimatedValue] ?? "").trim() : "",
      notes: mapping.notes ? String(row[mapping.notes] ?? "").trim() : "",
    }));

    const res = await commitLeadImportAction({ filename, rows: mappedRows });
    setImporting(false);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    setResult({
      createdRows: res.data.createdRows,
      skippedRows: res.data.skippedRows,
      errors: res.data.errors,
    });
    toast.success(`Imported ${res.data.createdRows} leads (${res.data.skippedRows} skipped)`);
  }

  function downloadErrors() {
    if (!result?.errors.length) return;
    const csv = [
      "Row,Error",
      ...result.errors.map((e) => `${e.row},"${e.message.replace(/"/g, '""')}"`),
    ].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `import-errors-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>1. Upload CSV or Excel file</CardTitle>
          <CardDescription>
            Export your Google Sheet as CSV or XLSX (up to 5,000 rows per batch).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-[12px] border border-dashed border-[var(--border-strong)] bg-[var(--surface-subtle)] p-8 text-center hover:bg-[var(--surface-sunken)]">
            <Upload className="mb-2 h-6 w-6 text-[var(--text-secondary)]" />
            <span className="text-sm font-medium">
              {filename ? `Selected: ${filename} (${rawRows.length} rows)` : "Click to choose .csv or .xlsx file"}
            </span>
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={handleFileChange}
              className="hidden"
              data-testid="import-file-input"
            />
          </label>
        </CardContent>
      </Card>

      {headers.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>2. Map Columns</CardTitle>
            <CardDescription>
              Verify how your sheet columns map to DealPilot fields.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TARGET_FIELDS.map((field) => (
              <div key={field.key} className="space-y-1">
                <Label htmlFor={`map-${field.key}`}>
                  {field.label} {field.required ? "*" : ""}
                </Label>
                <Select
                  id={`map-${field.key}`}
                  value={mapping[field.key] ?? ""}
                  onChange={(e) => setMapping({ ...mapping, [field.key]: e.target.value })}
                >
                  <option value="">— Skip —</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </Select>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {rawRows.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>3. Preview (first 5 rows)</CardTitle>
            <CardDescription>
              Invalid rows are skipped and listed in the downloadable error report.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Company</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rawRows.slice(0, 5).map((r, idx) => (
                  <TableRow key={idx}>
                    <TableCell>{mapping.companyName ? r[mapping.companyName] : "—"}</TableCell>
                    <TableCell>{mapping.contactName ? r[mapping.contactName] : "—"}</TableCell>
                    <TableCell>{mapping.phone ? r[mapping.phone] : "—"}</TableCell>
                    <TableCell>{mapping.email ? r[mapping.email] : "—"}</TableCell>
                    <TableCell>{mapping.status ? r[mapping.status] : "new"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <div className="flex justify-end">
              <Button onClick={handleCommit} disabled={importing}>
                {importing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Importing {rawRows.length} rows…
                  </>
                ) : (
                  `Import ${rawRows.length} rows`
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {result ? (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-[var(--success)]">
              <CheckCircle2 className="h-5 w-5" />
              <CardTitle>Import Complete</CardTitle>
            </div>
            <CardDescription>
              Created <strong>{result.createdRows}</strong> leads · Skipped{" "}
              <strong>{result.skippedRows}</strong> rows.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {result.errors.length > 0 ? (
              <div className="space-y-2">
                <Button variant="outline" size="sm" onClick={downloadErrors}>
                  <Download className="h-4 w-4" />
                  Download error report ({result.errors.length})
                </Button>
                <ul className="max-h-40 space-y-1 overflow-y-auto rounded-[8px] border border-[var(--border)] bg-[var(--surface-subtle)] p-3 text-xs text-[var(--danger)]">
                  {result.errors.slice(0, 20).map((err, i) => (
                    <li key={i}>
                      Row {err.row}: {err.message}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <Link href="/leads">
              <Button>View imported leads</Button>
            </Link>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
