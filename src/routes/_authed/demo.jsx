import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FlaskConical, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { clearDemo, demoState, seedDemo } from "@/lib/fns/demo";
import PageHeader from "@/components/common/PageHeader";
import Panel from "@/components/common/Panel";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/_authed/demo")({
  head: () => ({ meta: [{ title: "Demo mode · TrustCircle" }] }),
  component: DemoPage,
});

function DemoPage() {
  const queryClient = useQueryClient();
  const fetchState = useServerFn(demoState);
  const seed = useServerFn(seedDemo);
  const clear = useServerFn(clearDemo);

  const [confirming, setConfirming] = useState(false);
  const { data, isLoading } = useQuery({ queryKey: ["demo"], queryFn: () => fetchState() });

  const seedMutation = useMutation({
    mutationFn: () => seed(),
    onSuccess: (result) => {
      toast.success(result.created ? "Demo circle created" : "Demo circle already exists");
      queryClient.invalidateQueries();
    },
    onError: (err) => toast.error(err?.message || "Could not create the demo circle."),
  });

  const clearMutation = useMutation({
    mutationFn: () => clear(),
    onSuccess: () => {
      toast.success("Demo data removed");
      queryClient.invalidateQueries();
    },
    onError: (err) => toast.error(err?.message || "Could not remove the demo data."),
  });

  return (
    <div>
      <PageHeader
        title="Demo mode"
        description="Explore a sample circle without touching your real family data."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="What the demo includes">
          <ul className="space-y-2 text-[11px] leading-relaxed text-muted-foreground">
            <li>• A sample family circle with three demonstration members.</li>
            <li>• One pending verification request addressed to you.</li>
            <li>• One verified request in the history.</li>
            <li>• One pending emergency request with an amount.</li>
            <li>• One scam report under review.</li>
            <li>• Matching notifications and audit entries.</li>
          </ul>

          <div className="mt-4 rounded-xl border border-amber-400/25 bg-amber-400/10 p-3 text-[11px] leading-relaxed text-amber-200">
            Every demo record is marked <strong>DEMO DATA</strong> and lives in its own circle. Demo
            members are not real accounts, so you cannot receive their responses — the pending
            request is addressed to you so you can try the response flow yourself.
          </div>
        </Panel>

        <Panel title="Demo controls">
          {isLoading ? (
            <Skeleton className="h-24 rounded-xl" />
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl border border-white/8 bg-background/40 p-3">
                <p className="text-xs font-medium">
                  Status:{" "}
                  {data?.active ? (
                    <span className="text-amber-300">Demo data loaded</span>
                  ) : (
                    <span className="text-muted-foreground">No demo data</span>
                  )}
                </p>
                {data?.groupName && (
                  <p className="mt-1 text-[11px] text-muted-foreground">{data.groupName}</p>
                )}
              </div>

              <Button
                className="w-full gap-2"
                disabled={seedMutation.isPending || data?.active}
                onClick={() => seedMutation.mutate()}
              >
                {seedMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FlaskConical className="h-4 w-4" />
                )}
                {data?.active ? "Demo data already loaded" : "Load demo data"}
              </Button>

              <Button
                variant="ghost"
                className="w-full gap-2 text-rose-300 hover:bg-rose-400/10 hover:text-rose-200"
                disabled={clearMutation.isPending || !data?.active}
                onClick={() => {
                  if (!confirming) {
                    setConfirming(true);
                    return;
                  }
                  setConfirming(false);
                  clearMutation.mutate();
                }}
              >
                {clearMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
                {confirming ? "Tap again to remove all demo records" : "Remove demo data"}
              </Button>

              {data?.active && (
                <Button asChild variant="secondary" className="w-full">
                  <Link to="/circles/$groupId" params={{ groupId: data.groupId }}>
                    Open the demo circle
                  </Link>
                </Button>
              )}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}