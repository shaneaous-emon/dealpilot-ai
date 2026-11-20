export interface MetricsOverview {
  scope: "personal" | "team";
  periodLabel: string;
  kpis: {
    newLeads: number;
    openLeads: number;
    activeDeals: number;
    pipelineValue: string;
    weightedPipeline: string;
    wonValue: string;
    winRate: number;
    leadToDealConversion: number;
    proposalConversion: number;
    overdueTasks: number;
    dueTodayTasks: number;
    followUpCompletionRate: number;
    averageSalesCycleDays: number;
    targetAmount: string;
    targetAttainment: number;
    staleDeals: number;
    proposalsAwaitingResponse: number;
  };
  activitiesByType: Record<string, number>;
  pipelineByStage: {
    stageName: string;
    count: number;
    totalAmount: number;
    weightedAmount: number;
  }[];
  lossReasons: { reason: string; count: number }[];
}

export const KPI_DEFINITIONS: Record<string, string> = {
  newLeads: "Leads created inside the selected period (excluding deleted/demo).",
  openLeads: "Active leads not converted, disqualified, or archived.",
  activeDeals: "Open deals (status = open) across all active pipeline stages.",
  pipelineValue: "Sum of open deal amounts (BDT).",
  weightedPipeline: "Σ(Open Deal Amount × Deal Probability%) across open deals.",
  wonValue: "Sum of final_amount for deals closed Won within the period.",
  winRate: "Won deals ÷ (Won + Lost deals) closed within the period.",
  leadToDealConversion: "Converted leads ÷ total eligible leads created in period.",
  proposalConversion: "Won deals ÷ deals with Sent/Accepted proposals.",
  overdueTasks: "Open tasks where due_at < current time in workspace timezone.",
  followUpCompletionRate: "Completed tasks ÷ total due tasks in the period.",
  averageSalesCycleDays: "Average days from deal created_at to closed_at (Won deals).",
  targetAttainment: "Won Value ÷ Target Amount for the current month.",
  staleDeals: "Open deals with no activity beyond the workspace stale threshold.",
};
