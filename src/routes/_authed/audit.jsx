import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ScrollText } from "lucide-react";
import { listAudit } from "@/lib/fns/dashboard";
import { formatDateTime, labelize } from "@/lib/format";
import PageHeader from "@/components/common/PageHeader";
import Panel from "@/components/common/Panel";
import EmptyState from "@/components/common/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/_authed/audit")({
  head: () => ({ meta: [{ title: "Audit log · TrustCircle" }] }),
  component: AuditPage,
});

const selectClass =
  "h-9 rounded-xl border border-input bg-background/60 px-3 text-xs text-foreground outline-none focus:border-primary/60";

function AuditPage() {
  const [groupId, setGroupId] = useState("all");
  const fetchAudit = useServerFn(listAudit);
  const { data, isLoading } = useQuery({
    queryKey: ["audit", groupId],
    queryFn: () => fetchAudit({ data: { groupId } }),
  });

  const items = data?.items ?? [];
  const groups = data?.groups ?? [];

  return (
    <div>
      <PageHeader
        title="Audit log"
        description="An append-only record of circle changes, requests and responses. Entries are written by the server only."
        action={
          groups.length > 0 && (
            <select
              className={selectClass}
              value={groupId}
              onChange={(event) => setGroupId(event.target.value)}
            >
              <option value="all">All circles</option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </select>
          )
        }
      />

      <Panel bodyClassName="p-0">
        {isLoading ? (
          <div className="p-5">
            <Skeleton className="h-52 rounded-xl" />
          </div>
        ) : items.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={ScrollText}
              title="No audit entries yet"
              description="Create a circle or send a request and the event will be recorded here."
            />
          </div>
        ) : (
          <ol className="divide-y divide-white/5">
            {items.map((entry) => (
              <li key={entry.id} className="flex items-start gap-3 px-5 py-3">
                <span className="mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-white/5">
                  <ScrollText className="h-3 w-3 text-muted-foreground" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs">{entry.event_description}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[10px] text-muted-foreground">
                    <span>{formatDateTime(entry.created_date)}</span>
                    <span>·</span>
                    <span className="font-mono">{labelize(entry.action_type)}</span>
                    {entry.group_name && (
                      <>
                        <span>·</span>
                        <span>{entry.group_name}</span>
                      </>
                    )}
                    <span>·</span>
                    <span>{entry.actor_name}</span>
                    {entry.is_demo && (
                      <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-1.5 text-[9px] font-semibold uppercase text-amber-300">
                        Demo
                      </span>
                    )}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Panel>

      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
        You see events you performed, plus every event in circles where you are the owner or an
        administrator.
      </p>
    </div>
  );
}