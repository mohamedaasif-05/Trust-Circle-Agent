import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Download, Flag, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { listCircleMembers } from "@/lib/fns/groups";
import { getEvidenceUrl, listReports, updateReportStatus } from "@/lib/fns/scam";
import { formatDate, labelize } from "@/lib/format";
import PageHeader from "@/components/common/PageHeader";
import Panel from "@/components/common/Panel";
import StatusPill from "@/components/common/StatusPill";
import EmptyState from "@/components/common/EmptyState";
import ReportForm from "@/components/reports/ReportForm";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/_authed/reports")({
  head: () => ({ meta: [{ title: "Scam reports · TrustCircle" }] }),
  component: ReportsPage,
});

const selectClass =
  "h-8 rounded-lg border border-input bg-background/60 px-2 text-[11px] text-foreground outline-none focus:border-primary/60";

function ReportsPage() {
  const queryClient = useQueryClient();
  const fetchCircles = useServerFn(listCircleMembers);
  const fetchReports = useServerFn(listReports);
  const review = useServerFn(updateReportStatus);
  const evidence = useServerFn(getEvidenceUrl);
  const [evidenceError, setEvidenceError] = useState("");

  const { data: circleData, isLoading: circlesLoading } = useQuery({
    queryKey: ["circle-members"],
    queryFn: () => fetchCircles(),
  });
  const { data, isLoading } = useQuery({ queryKey: ["reports"], queryFn: () => fetchReports() });

  const reviewMutation = useMutation({
    mutationFn: (payload) => review({ data: payload }),
    onSuccess: () => {
      toast.success("Report status updated");
      queryClient.invalidateQueries();
    },
    onError: (err) => toast.error(err?.message || "Could not update the report."),
  });

  const openEvidence = async (id) => {
    setEvidenceError("");
    try {
      const result = await evidence({ data: { id } });
      window.open(result.url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setEvidenceError(err?.message || "Evidence could not be opened.");
    }
  };

  const items = data?.items ?? [];

  return (
    <div>
      <PageHeader
        title="Scam reporting center"
        description="Report impersonation, fake emergency requests and suspicious contact. Every report gets a reference number."
      />

      <div className="grid gap-4 lg:grid-cols-[0.95fr_1.05fr]">
        {circlesLoading ? (
          <Skeleton className="h-[600px] rounded-2xl" />
        ) : (
          <ReportForm circles={circleData?.circles ?? []} />
        )}

        <Panel
          title="Your reports"
          description="Circle administrators can review reports filed inside their circle."
          action={<StatusPill status="submitted" className="hidden sm:inline-flex" />}
        >
          {evidenceError && (
            <p className="mb-3 rounded-lg border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-xs text-rose-200">
              {evidenceError}
            </p>
          )}

          {isLoading ? (
            <Skeleton className="h-40 rounded-xl" />
          ) : items.length === 0 ? (
            <EmptyState
              icon={Flag}
              title="No reports yet"
              description="If someone impersonated a family member, file a report so the pattern is on record."
            />
          ) : (
            <div className="space-y-2">
              {items.map((report) => (
                <div key={report.id} className="rounded-xl border border-white/8 bg-background/40 p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] font-semibold text-primary">
                        {report.report_reference}
                      </p>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">
                        {labelize(report.scam_category)} ·{" "}
                        {formatDate(report.incident_date || report.created_date)}
                        {report.group_name ? ` · ${report.group_name}` : ""}
                      </p>
                    </div>
                    <StatusPill status={report.report_status} />
                  </div>

                  <p className="mt-2 line-clamp-3 text-[11px] leading-relaxed text-muted-foreground">
                    {report.description}
                  </p>

                  {report.related_member_name && (
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      Related member: {report.related_member_name}
                    </p>
                  )}

                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {report.evidence_file && (
                      <button
                        type="button"
                        onClick={() => openEvidence(report.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[10px] text-muted-foreground transition-colors hover:text-foreground"
                      >
                        <Download className="h-3 w-3" /> Open evidence
                      </button>
                    )}
                    {data?.canReview && (
                      <select
                        className={selectClass}
                        value={report.report_status}
                        onChange={(event) =>
                          reviewMutation.mutate({ id: report.id, status: event.target.value })
                        }
                      >
                        <option value="submitted">Submitted</option>
                        <option value="under_review">Under review</option>
                        <option value="resolved">Resolved</option>
                        <option value="closed">Closed</option>
                      </select>
                    )}
                  </div>

                  {report.reviewer_note && (
                    <p className="mt-2 rounded-lg border border-white/8 bg-card/60 px-2 py-1.5 text-[10px] text-muted-foreground">
                      Reviewer: {report.reviewer_note}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          <p className="mt-3 flex items-start gap-1.5 text-[10px] leading-relaxed text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400" />
            Evidence is stored privately. Unrelated circle members never see it.
          </p>
        </Panel>
      </div>
    </div>
  );
}