import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Fingerprint, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { listCircleMembers } from "@/lib/fns/groups";
import {
  cancelVerification,
  listVerifications,
  respondVerification,
} from "@/lib/fns/verification";
import { formatDateTime, timeLeft } from "@/lib/format";
import PageHeader from "@/components/common/PageHeader";
import Panel from "@/components/common/Panel";
import StatusPill from "@/components/common/StatusPill";
import EmptyState from "@/components/common/EmptyState";
import VerificationForm from "@/components/verification/VerificationForm";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/verify")({
  head: () => ({ meta: [{ title: "Verify identity · TrustCircle" }] }),
  component: VerifyPage,
});

function VerifyPage() {
  const queryClient = useQueryClient();
  const fetchCircles = useServerFn(listCircleMembers);
  const fetchVerifications = useServerFn(listVerifications);
  const respond = useServerFn(respondVerification);
  const cancel = useServerFn(cancelVerification);

  const { data: circleData, isLoading: circlesLoading } = useQuery({
    queryKey: ["circle-members"],
    queryFn: () => fetchCircles(),
  });
  const { data, isLoading } = useQuery({
    queryKey: ["verifications"],
    queryFn: () => fetchVerifications({ data: {} }),
  });

  const respondMutation = useMutation({
    mutationFn: (payload) => respond({ data: payload }),
    onSuccess: (result) => {
      toast.success(result.status === "verified" ? "Identity confirmed" : "Request rejected");
      queryClient.invalidateQueries();
    },
    onError: (err) => toast.error(err?.message || "Could not record your answer."),
  });

  const cancelMutation = useMutation({
    mutationFn: (payload) => cancel({ data: payload }),
    onSuccess: () => {
      toast.success("Request cancelled");
      queryClient.invalidateQueries();
    },
    onError: (err) => toast.error(err?.message || "Could not cancel the request."),
  });

  const circles = circleData?.circles ?? [];
  const items = data?.items ?? [];
  const meId = data?.meId;
  const incoming = items.filter(
    (item) => item.recipient_id === meId && item.verification_status === "pending",
  );

  return (
    <div>
      <PageHeader
        title="Verify identity"
        description="Ask a family member to confirm something before you act on it. Only the person you choose can answer."
        action={
          <Button asChild variant="secondary" size="sm">
            <Link to="/history">Verification history</Link>
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
        {circlesLoading ? <Skeleton className="h-[520px] rounded-2xl" /> : <VerificationForm circles={circles} />}

        <div className="space-y-4">
          <Panel
            title="Waiting for your answer"
            description="These were sent to you. Only you can respond."
            action={<StatusPill status="pending" className="hidden sm:inline-flex" />}
          >
            {isLoading ? (
              <Skeleton className="h-32 rounded-xl" />
            ) : incoming.length === 0 ? (
              <EmptyState
                icon={Fingerprint}
                title="Nothing needs your answer"
                description="When a family member asks you to confirm something, it appears here and in your notifications."
              />
            ) : (
              <div className="space-y-2">
                {incoming.map((item) => (
                  <RequestRow
                    key={item.id}
                    item={item}
                    meId={meId}
                    busy={respondMutation.isPending}
                    onRespond={(decision) =>
                      respondMutation.mutate({ id: item.id, decision })
                    }
                  />
                ))}
              </div>
            )}
          </Panel>

          <Panel title="All requests involving you" description="Newest first">
            {isLoading ? (
              <Skeleton className="h-40 rounded-xl" />
            ) : items.length === 0 ? (
              <EmptyState
                icon={Fingerprint}
                title="No requests yet"
                description="Send your first verification request using the form on this page."
              />
            ) : (
              <div className="space-y-2">
                {items.slice(0, 12).map((item) => (
                  <RequestRow
                    key={item.id}
                    item={item}
                    meId={meId}
                    busy={cancelMutation.isPending}
                    onCancel={() => cancelMutation.mutate({ id: item.id })}
                  />
                ))}
              </div>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}

function RequestRow({ item, meId, busy, onRespond, onCancel }) {
  const incoming = item.recipient_id === meId;
  const pending = item.verification_status === "pending";

  return (
    <div className="rounded-xl border border-border bg-secondary/40 p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold">
            {incoming ? `${item.requester_name} → you` : `You → ${item.recipient_name}`}
          </p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            {item.group_name} · {formatDateTime(item.created_date)}
            {pending && item.expiration_date ? ` · ${timeLeft(item.expiration_date)}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {item.is_demo && (
            <span className="rounded-full border border-warning/30 bg-warning/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-warning">
              Demo
            </span>
          )}
          <StatusPill status={item.verification_status} />
        </div>
      </div>

      <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{item.reason}</p>

      {item.response_date && (
        <p className="mt-1.5 text-[10px] text-muted-foreground">
          Answered {formatDateTime(item.response_date)}
        </p>
      )}

      {pending && incoming && (
        <div className="mt-3 flex gap-2">
          <Button
            size="sm"
            className="gap-1.5 bg-success text-success-foreground hover:bg-success/90"
            disabled={busy}
            onClick={() => onRespond("verified")}
          >
            <Check className="h-3.5 w-3.5" /> Confirm it&rsquo;s me
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
            disabled={busy}
            onClick={() => onRespond("rejected")}
          >
            <X className="h-3.5 w-3.5" /> That wasn&rsquo;t me
          </Button>
        </div>
      )}

      {pending && !incoming && onCancel && (
        <div className="mt-3">
          <Button
            size="sm"
            variant="ghost"
            className="text-[11px] text-muted-foreground hover:text-rose-600"
            disabled={busy}
            onClick={onCancel}
          >
            Cancel request
          </Button>
        </div>
      )}
    </div>
  );
}