"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download, Info, Printer } from "lucide-react";
import { KPI_DEFINITIONS, type MetricsOverview } from "@/modules/analytics/constants";
import { formatBDT, formatBDTCompact } from "@/lib/format/money";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function AnalyticsClient({
  overview,
  canTeam,
  activePeriod,
}: {
  overview: MetricsOverview;
  canTeam: boolean;
  activePeriod: string;
}) {
  const router = useRouter();

  const kpiCards = [
    { key: "newLeads", label: "New Leads", value: String(overview.kpis.newLeads) },
    { key: "openLeads", label: "Open Leads", value: String(overview.kpis.openLeads) },
    { key: "activeDeals", label: "Active Deals", value: String(overview.kpis.activeDeals) },
    {
      key: "pipelineValue",
      label: "Pipeline Value",
      value: formatBDTCompact(overview.kpis.pipelineValue),
    },
    {
      key: "weightedPipeline",
      label: "Weighted Pipeline",
      value: formatBDTCompact(overview.kpis.weightedPipeline),
    },
    {
      key: "wonValue",
      label: "Won Revenue",
      value: formatBDT(overview.kpis.wonValue),
    },
    { key: "winRate", label: "Win Rate", value: `${overview.kpis.winRate}%` },
    {
      key: "leadToDealConversion",
      label: "Lead → Deal",
      value: `${overview.kpis.leadToDealConversion}%`,
    },
    {
      key: "proposalConversion",
      label: "Proposal → Won",
      value: `${overview.kpis.proposalConversion}%`,
    },
    {
      key: "followUpCompletionRate",
      label: "Follow-up Completion",
      value: `${overview.kpis.followUpCompletionRate}%`,
    },
    {
      key: "averageSalesCycleDays",
      label: "Avg Sales Cycle",
      value: `${overview.kpis.averageSalesCycleDays}d`,
    },
    {
      key: "targetAttainment",
      label: "Target Attainment",
      value: `${overview.kpis.targetAttainment}%`,
    },
  ];

  function exportCsv() {
    const rows = [
      ["Metric", "Value", "Definition"],
      ...kpiCards.map((c) => [c.label, c.value, KPI_DEFINITIONS[c.key] ?? ""]),
    ];
    const csv = rows.map((r) => r.map((x) => `"${x.replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dealpilot-analytics-${overview.scope}-${activePeriod}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex flex-wrap items-center gap-1.5">
          {canTeam ? (
            <>
              <Button
                size="sm"
                variant={overview.scope === "team" ? "default" : "outline"}
                onClick={() => router.push(`/analytics?scope=team&period=${activePeriod}`)}
              >
                Team View
              </Button>
              <Button
                size="sm"
                variant={overview.scope === "personal" ? "default" : "outline"}
                onClick={() => router.push(`/analytics?scope=personal&period=${activePeriod}`)}
              >
                My Performance
              </Button>
            </>
          ) : null}

          {(
            [
              ["this_month", "This Month"],
              ["last_month", "Last Month"],
              ["this_quarter", "This Quarter"],
              ["all", "All Time"],
            ] as const
          ).map(([key, label]) => (
            <Button
              key={key}
              size="sm"
              variant={activePeriod === key ? "secondary" : "ghost"}
              onClick={() => router.push(`/analytics?scope=${overview.scope}&period=${key}`)}
            >
              {label}
            </Button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={exportCsv}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button size="sm" variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print Report
          </Button>
        </div>
      </div>

      {/* KPI Grid with "How calculated" tooltips */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((c) => (
          <Card key={c.key}>
            <CardHeader className="pb-1">
              <div className="flex items-center justify-between gap-1">
                <CardDescription>{c.label}</CardDescription>
                <span title={KPI_DEFINITIONS[c.key]} className="text-[var(--text-muted)]">
                  <Info className="h-3.5 w-3.5" />
                </span>
              </div>
              <CardTitle className="text-2xl">{c.value}</CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>

      {/* Pipeline by Stage Chart */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Open Pipeline by Stage (BDT)</CardTitle>
            <CardDescription>Total vs weighted value across active pipeline stages.</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overview.pipelineByStage}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e6e6e6" />
                <XAxis dataKey="stageName" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="totalAmount" name="Total Amount" fill="#171717" radius={[4, 4, 0, 0]} />
                <Bar
                  dataKey="weightedAmount"
                  name="Weighted Value"
                  fill="#737373"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Activities &amp; Loss Reasons</CardTitle>
            <CardDescription>Breakdown for {overview.periodLabel}.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase text-[var(--text-muted)]">
                Activities Logged
              </h4>
              {Object.keys(overview.activitiesByType).length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">No activities in this period.</p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(overview.activitiesByType).map(([type, count]) => (
                    <div
                      key={type}
                      className="flex items-center justify-between rounded-[8px] border border-[var(--border)] px-3 py-1.5 text-xs"
                    >
                      <span className="capitalize">{type.replace("_", " ")}</span>
                      <span className="font-semibold">{count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase text-[var(--text-muted)]">
                Deal Loss Reasons
              </h4>
              {overview.lossReasons.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">No lost deals recorded.</p>
              ) : (
                <div className="space-y-1.5">
                  {overview.lossReasons.map((lr) => (
                    <div
                      key={lr.reason}
                      className="flex items-center justify-between text-xs"
                    >
                      <span>{lr.reason}</span>
                      <span className="font-semibold">{lr.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
