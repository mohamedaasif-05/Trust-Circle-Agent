import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { History } from "lucide-react";
import { listVerifications } from "@/lib/fns/verification";
import { formatDateTime, timeLeft } from "@/lib/format";
import PageHeader from "@/components/common/PageHeader";
import Panel from "@/components/common/Panel";
import StatusPill from "@/components/common/StatusPill";
import EmptyState from "@/components/common/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/history")({
  head: () => ({ meta: [{ title: "Verification history · TrustCircle" }] }),
  component: HistoryPage,
});

const filters = [
  ["all", "All"],
  ["pending", "Pending"],
  ["verified", "Verified"],
  ["rejected", "Rejected"],
  ["expired", "Expired"],
  ["cancelled", "Cancelled"],
];

function HistoryPage() {
  const [status, setStatus] = useState("all");
  const fetchVerifications = useServerFn(listVerifications);
  const { data, isLoading } = useQuery({
    queryKey: ["verifications", status],
    queryFn: () => fetchVerifications({ data: { status } }),
  });

  const items = data?.items ?? [];
  const counts = data?.counts ?? { all: 0 };
  const meId = data?.meId;

  return (
    <div>
      <PageHeader
        title="Verification history"
        description="Every identity verification you sent or received, with the exact response time."
      />

      <div className="mb-4 flex flex-wrap gap-1.5">
        {filters.map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setStatus(value)}
            className={cn(
              "rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors",
              status === value
                ? "border-primary/40 bg-primary/15 text-foreground"
                : "border-white/10 bg-card/40 text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
            <span className="ml-1.5 text-[10px] tabular-nums opacity-60">
              {counts[value] ?? 0}
            </span>
          </button>
        ))}
      </div>

      <Panel bodyClassName="p-0">
        {isLoading ? (
          <div className="p-5">
            <Skeleton className="h-40 rounded-xl" />
          </div>
        ) : items.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={History}
              title="Nothing in this filter"
              description="Verification requests you send or receive are recorded here permanently."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <div className="min-w-[880px]">
              <div className="grid grid-cols-[110px_1fr_1fr_1.5fr_140px_130px_110px] gap-3 border-b border-white/8 px-5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                <span>Reference</span>
                <span>Requester</span>
                <span>Recipient</span>
                <span>Reason</span>
                <span>Created</span>
                <span>Response</span>
                <span>Status</span>
              </div>
              {items.map((item) => (
                <div
                  key={item.id}
                  className="grid grid-cols-[110px_1fr_1fr_1.5fr_140px_130px_110px] items-center gap-3 border-b border-white/5 px-5 py-3 text-xs last:border-0"
                >
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {item.request_reference || item.id.slice(0, 8)}
                  </span>
                  <span className="truncate">
                    {item.requester_name}
                    {item.requester_id === meId && (
                      <span className="ml-1 text-[10px] text-muted-foreground">(you)</span>
                    )}
                  </span>
                  <span className="truncate">
                    {item.recipient_name}
                    {item.recipient_id === meId && (
                      <span className="ml-1 text-[10px] text-muted-foreground">(you)</span>
                    )}
                  </span>
                  <span className="truncate text-[11px] text-muted-foreground" title={item.reason}>
                    {item.reason}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {formatDateTime(item.created_date)}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {item.response_date
                      ? formatDateTime(item.response_date)
                      : item.verification_status === "pending"
                        ? timeLeft(item.expiration_date)
                        : "—"}
                  </span>
                  <span className="flex items-center gap-1.5">
                    {item.is_demo && (
                      <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-amber-300">
                        Demo
                      </span>
                    )}
                    <StatusPill status={item.verification_status} />
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Panel>

      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
        A verified row means the recipient&rsquo;s registered account responded to that specific
        challenge. It does not prove who was physically using the account.
      </p>
    </div>
  );
}