import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Activity,
  ArrowRight,
  Check,
  Clock,
  Fingerprint,
  Flag,
  Siren,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { getDashboard } from "@/lib/fns/dashboard";
import { listMyInvitations, respondInvitation } from "@/lib/fns/groups";
import { formatDateTime } from "@/lib/format";
import PageHeader from "@/components/common/PageHeader";
import Panel from "@/components/common/Panel";
import StatCard from "@/components/common/StatCard";
import StatusPill from "@/components/common/StatusPill";
import EmptyState from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/_authed/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard · TrustCircle" }] }),
  component: DashboardPage,
});

const quickActions = [
  {
    label: "Add Family Member",
    description: "Create a circle or invite someone",
    to: "/circles",
    icon: UserPlus,
  },
  {
    label: "Verify Identity",
    description: "Confirm who is really asking",
    to: "/verify",
    icon: Fingerprint,
  },
  {
    label: "Emergency Request",
    description: "Ask your circle to confirm",
    to: "/emergency",
    icon: Siren,
  },
  {
    label: "Report Scam",
    description: "Flag a suspicious contact",
    to: "/reports",
    icon: Flag,
  },
];

function DashboardPage() {
  const fetchDashboard = useServerFn(getDashboard);
  const fetchInvitations = useServerFn(listMyInvitations);
  const respond = useServerFn(respondInvitation);
  const queryClient = useQueryClient();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => fetchDashboard(),
  });
  const { data: inviteData } = useQuery({
    queryKey: ["invitations"],
    queryFn: () => fetchInvitations(),
  });

  const invitationMutation = useMutation({
    mutationFn: (payload) => respond({ data: payload }),
    onSuccess: (result) => {
      toast.success(result.joined ? "You joined the circle" : "Invitation declined");
      queryClient.invalidateQueries();
    },
    onError: (err) => toast.error(err?.message || "Could not respond to the invitation."),
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-40 rounded-2xl" />
      </div>
    );
  }

  if (isError) {
    return (
      <Panel title="Dashboard could not load">
        <p className="text-sm text-muted-foreground">{error?.message || "Something went wrong."}</p>
        <Button className="mt-4" variant="secondary" onClick={() => refetch()}>
          Try again
        </Button>
      </Panel>
    );
  }

  const { stats, profile, timeline } = data;
  const firstName = (profile?.full_name || "").split(" ")[0] || "there";
  const invitations = inviteData?.invitations ?? [];
  const pendingVerifications = data.pendingVerifications ?? [];
  const pendingEmergencies = data.pendingEmergencies ?? [];
  const activities = (timeline ?? []).slice(0, 6);

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Welcome back, ${firstName}`}
        description="A simple overview of your circle and everything waiting on you."
        action={
          <Button asChild size="sm" className="gap-2">
            <Link to="/verify">
              <Fingerprint className="h-4 w-4" /> Verify identity
            </Link>
          </Button>
        }
      />

      {invitations.length > 0 && (
        <div className="space-y-2">
          {invitations.map((invitation) => (
            <div
              key={invitation.id}
              className="flex flex-col gap-3 rounded-2xl border border-primary/20 bg-accent p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-card">
                  <Users className="h-4 w-4 text-primary" />
                </span>
                <div>
                  <p className="text-sm font-semibold">
                    {invitation.inviter_name} invited you to {invitation.group_name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Invitation expires {formatDateTime(invitation.expiration_date)}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="gap-1.5"
                  disabled={invitationMutation.isPending}
                  onClick={() =>
                    invitationMutation.mutate({ invitationId: invitation.id, accept: true })
                  }
                >
                  <Check className="h-3.5 w-3.5" /> Accept
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="bg-card"
                  disabled={invitationMutation.isPending}
                  onClick={() =>
                    invitationMutation.mutate({ invitationId: invitation.id, accept: false })
                  }
                >
                  <X className="h-3.5 w-3.5" /> Decline
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Family Members"
          value={stats.members}
          icon={Users}
          tone="accent"
          hint="People in your circles"
        />
        <StatCard
          label="Pending Requests"
          value={stats.pendingIncoming}
          icon={Clock}
          tone="warn"
          hint="Waiting for your answer"
        />
        <StatCard
          label="Verified Requests"
          value={stats.verified}
          icon={Check}
          tone="verified"
          hint="Confirmed responses"
        />
        <StatCard
          label="Scam Reports"
          value={stats.reports}
          icon={Flag}
          tone="default"
          hint="Reports you filed"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {quickActions.map((action) => (
          <Link
            key={action.to}
            to={action.to}
            className="group flex items-start gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent">
              <action.icon className="h-4 w-4 text-primary" />
            </span>
            <span className="min-w-0">
              <span className="flex items-center gap-1 text-sm font-semibold text-foreground">
                {action.label}
                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </span>
              <span className="mt-0.5 block text-[11px] leading-relaxed text-muted-foreground">
                {action.description}
              </span>
            </span>
          </Link>
        ))}
      </div>

      {(pendingVerifications.length > 0 || pendingEmergencies.length > 0) && (
        <Panel
          title="Waiting for your answer"
          description="Only the intended recipient can respond. These expire automatically."
        >
          <div className="space-y-2">
            {pendingVerifications.map((item) => (
              <Link
                key={item.id}
                to="/verify"
                className="flex items-start justify-between gap-3 rounded-xl border border-border bg-secondary/40 p-3 transition-colors hover:border-primary/30"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-xs font-semibold">
                    <Fingerprint className="h-3.5 w-3.5 text-primary" /> {item.requester_name}
                    {item.is_demo && <StatusPill status="demo" />}
                  </p>
                  <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">{item.reason}</p>
                </div>
                <div className="shrink-0 text-right">
                  <StatusPill status={item.verification_status} />
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    {formatDateTime(item.expiration_date)}
                  </p>
                </div>
              </Link>
            ))}
            {pendingEmergencies.map((item) => (
              <Link
                key={item.id}
                to="/emergency"
                className="flex items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-3 transition-colors hover:border-destructive/50"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-xs font-semibold">
                    <Siren className="h-3.5 w-3.5 text-rose-600" /> {item.requester_name}
                  </p>
                  <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">
                    {item.description}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <StatusPill status={item.priority} />
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    {formatDateTime(item.expiration_date)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </Panel>
      )}

      <Panel
        title="Recent activities"
        description="Your own actions, recorded in the audit trail"
        action={
          <Button asChild variant="ghost" size="sm" className="gap-1 text-xs">
            <Link to="/history">
              View history <ArrowRight className="h-3 w-3" />
            </Link>
          </Button>
        }
      >
        {activities.length === 0 ? (
          <EmptyState
            icon={Activity}
            title="No activity yet"
            description="Create a circle or send a verification request and it will show up here."
          />
        ) : (
          <ol className="relative space-y-4 border-l border-border pl-5">
            {activities.map((entry) => (
              <li key={entry.id} className="relative">
                <span className="absolute -left-[26px] top-1 grid h-3 w-3 place-items-center rounded-full border border-primary/40 bg-card">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                </span>
                <p className="text-xs font-medium">{entry.event_description}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {formatDateTime(entry.created_date)} · {entry.action_type.replace(/_/g, " ")}
                </p>
              </li>
            ))}
          </ol>
        )}
      </Panel>
    </div>
  );
}