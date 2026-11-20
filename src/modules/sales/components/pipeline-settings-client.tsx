"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { updatePipelineStagesAction } from "@/modules/sales/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusChip } from "@/components/shared/status-chip";

export interface StageRow {
  id: string;
  name: string;
  sortOrder: number;
  probabilityDefault: number;
  isWon: boolean;
  isLost: boolean;
}

export function PipelineSettingsClient({ initialStages }: { initialStages: StageRow[] }) {
  const router = useRouter();
  const [stages, setStages] = React.useState(initialStages);
  const [saving, setSaving] = React.useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await updatePipelineStagesAction(
      stages.map((s) => ({
        id: s.id,
        name: s.name,
        probabilityDefault: s.probabilityDefault,
        sortOrder: s.sortOrder,
      })),
    );
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Pipeline stages updated");
    router.refresh();
  }

  return (
    <form onSubmit={handleSave}>
      <Card>
        <CardHeader>
          <CardTitle>Sales Pipeline Stages</CardTitle>
          <CardDescription>
            Customize stage names and default forecast probabilities. Won/Lost flags stay fixed.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {stages.map((s, idx) => (
            <div
              key={s.id}
              className="grid items-center gap-3 rounded-[8px] border border-[var(--border)] p-3 sm:grid-cols-12"
            >
              <div className="sm:col-span-1 text-xs font-medium text-[var(--text-secondary)]">
                #{s.sortOrder}
              </div>
              <div className="sm:col-span-6">
                <Input
                  value={s.name}
                  onChange={(e) =>
                    setStages((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, name: e.target.value } : row)),
                    )
                  }
                />
              </div>
              <div className="sm:col-span-3 flex items-center gap-2">
                <Input
                  type="number"
                  min={0}
                  max={100}
                  disabled={s.isWon || s.isLost}
                  value={s.probabilityDefault}
                  onChange={(e) =>
                    setStages((prev) =>
                      prev.map((row, i) =>
                        i === idx ? { ...row, probabilityDefault: Number(e.target.value) } : row,
                      ),
                    )
                  }
                />
                <span className="text-xs text-[var(--text-secondary)]">%</span>
              </div>
              <div className="sm:col-span-2 flex justify-end">
                {s.isWon ? (
                  <StatusChip label="Won" tone="success" />
                ) : s.isLost ? (
                  <StatusChip label="Lost" tone="danger" />
                ) : (
                  <StatusChip label="Open" tone="neutral" />
                )}
              </div>
            </div>
          ))}
          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save stages
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
