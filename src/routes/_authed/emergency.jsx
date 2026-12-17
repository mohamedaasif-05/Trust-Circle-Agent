import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, Check, Siren, X } from "lucide-react";
import { toast } from "sonner";
import { listCircleMembers } from "@/lib/fns/groups";
import {
  cancelEmergencyRequest,
  listEmergencyRequests,
  respondEmergencyRequest,
} from "@/lib/fns/emergency";
import { formatDateTime, labelize, money, timeLeft } from "@/lib/format";
import PageHeader from "@/components/common/PageHeader";
import Panel from "@/components/common/Panel";
import StatusPill from "@/components/common/StatusPill";
import EmptyState from "@/components/common/EmptyState";
import EmergencyForm from "@/components/emergency/EmergencyForm";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/_authed/emergency")({
  head: () => ({ meta: [{ title: "Emergency protocol · TrustCircle" }] }),
  component: EmergencyPage,
});

function EmergencyPage() {
  const queryClient = useQueryClient();
  const fetchCircles = useServerFn(listCircleMembers);
  const fetchRequests = useServerFn(listEmergencyRequests);
  const respond = useServerFn(respondEmergencyRequest);
  const cancel = useServerFn(cancelEmergencyRequest);

  const { data: circleData, isLoading: circlesLoading } = useQuery({
    queryKey: ["circle-members"],
    queryFn: () => fetchCircles(),
  });
  const { data, isLoading } = useQuery({
    queryKey: ["emergency"],
    queryFn: () => fetchRequests({ data: {} }),
  });

  const respondMutation = useMutation({
    mutationFn: (payload) => respond({ data: payload }),
    onSuccess: (result) => {
      toast.success(result.status === "verified" ? "Emergency request confirmed" : "Request rejected");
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

  const items = data?.items ?? [];
  const meId = data?.meId;

  return (
    <div>
      <PageHeader
        title="Trust emergency protocol"
        description="Confirm emergency requests inside the circle before anyone moves money or acts on a message."
      />

      <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-400/25 bg-amber-400/10 p-3 text-[11px] leading-relaxed text-amber-200">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          Never transfer money based only on an unverified message. A confirmed request means the
          account answered — it is not a guarantee the request is legitimate.
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-[0.95fr_1.05fr]">
        {circlesLoading ? (
          <Skeleton className="h-[560px] rounded-2xl" />
        ) : (
          <EmergencyForm circles={circleData?.circles ?? []} />
        )}

        <Panel
          title="Emergency requests"
          description="Every request expires automatically if nobody answers it."
        >
          {isLoading ? (
            <Skeleton className="h-40 rounded-xl" />
          ) : items.length === 0 ? (
            <EmptyState
              icon={Siren}
              title="No emergency requests"
              description="If a message ever claims there is an emergency, create a request here first."
            />
          ) : (
            <div className="space-y-2">
              {items.map((item) => {
                const incoming = item.recipient_id === meId;
                const pending = item.request_status === "pending";
                return (
                  <div key={item.id} className="rounded-xl border border-white/8 bg-background/40 p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold">
                          {incoming ? `${item.requester_name} → you` : `You → ${item.recipient_name}`}
                        </p>
                        <p className="mt-0.5 text-[10px] text-muted-foreground">
                          {item.request_reference} · {labelize(item.emergency_category)} ·{" "}
                          {formatDateTime(item.created_date)}
                          {pending ? ` · ${timeLeft(item.expiration_date)}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <StatusPill status={item.priority} />
                        <StatusPill status={item.request_status} />
                      </div>
                    </div>

                    <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                      {item.description}
                    </p>
                    {item.optional_amount ? (
                      <p className="mt-1 text-[11px] font-semibold text-amber-300">
                        Amount mentioned: {money(item.optional_amount)}
                      </p>
                    ) : null}

                    {pending && incoming && (
                      <div className="mt-3 flex gap-2">
                        <Button
                          size="sm"
                          className="gap-1.5 bg-success text-success-foreground hover:bg-success/90"
                          disabled={respondMutation.isPending}
                          onClick={() =>
                            respondMutation.mutate({ id: item.id, decision: "verified" })
                          }
                        >
                          <Check className="h-3.5 w-3.5" /> Confirm
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="gap-1.5 text-rose-300 hover:bg-rose-400/10 hover:text-rose-200"
                          disabled={respondMutation.isPending}
                          onClick={() =>
                            respondMutation.mutate({ id: item.id, decision: "rejected" })
                          }
                        >
                          <X className="h-3.5 w-3.5" /> Reject
                        </Button>
                      </div>
                    )}

                    {pending && !incoming && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="mt-3 text-[11px] text-muted-foreground hover:text-rose-300"
                        disabled={cancelMutation.isPending}
                        onClick={() => cancelMutation.mutate({ id: item.id })}
                      >
                        Cancel request
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}