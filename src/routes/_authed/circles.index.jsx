import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, Check, Mail, Users, X } from "lucide-react";
import { toast } from "sonner";
import { listGroups, listMyInvitations, respondInvitation } from "@/lib/fns/groups";
import { formatDateTime, initials } from "@/lib/format";
import PageHeader from "@/components/common/PageHeader";
import Panel from "@/components/common/Panel";
import StatusPill from "@/components/common/StatusPill";
import EmptyState from "@/components/common/EmptyState";
import CreateGroupDialog from "@/components/circles/CreateGroupDialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/_authed/circles/")({
  head: () => ({ meta: [{ title: "Family circles · TrustCircle" }] }),
  component: CirclesPage,
});

function CirclesPage() {
  const fetchGroups = useServerFn(listGroups);
  const fetchInvitations = useServerFn(listMyInvitations);
  const respond = useServerFn(respondInvitation);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({ queryKey: ["groups"], queryFn: () => fetchGroups() });
  const { data: inviteData } = useQuery({
    queryKey: ["invitations"],
    queryFn: () => fetchInvitations(),
  });

  const mutation = useMutation({
    mutationFn: (payload) => respond({ data: payload }),
    onSuccess: (result) => {
      toast.success(result.joined ? "You joined the circle" : "Invitation declined");
      queryClient.invalidateQueries();
    },
    onError: (err) => toast.error(err?.message || "Could not respond to the invitation."),
  });

  const groups = data?.groups ?? [];
  const invitations = inviteData?.invitations ?? [];

  return (
    <div>
      <PageHeader
        title="My Trust Circle"
        description="Each circle is a private group of people who can verify each other. You can belong to as many as you need."
        action={<CreateGroupDialog />}
      />

      {invitations.length > 0 && (
        <div className="mb-5 space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Invitations for you
          </h2>
          {invitations.map((invitation) => (
            <div
              key={invitation.id}
              className="flex flex-col gap-3 rounded-2xl border border-primary/20 bg-accent p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="text-sm font-semibold">
                  {invitation.inviter_name} invited you to {invitation.group_name}
                </p>
                <p className="text-xs text-muted-foreground">
                  Expires {formatDateTime(invitation.expiration_date)}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="gap-1.5"
                  disabled={mutation.isPending}
                  onClick={() => mutation.mutate({ invitationId: invitation.id, accept: true })}
                >
                  <Check className="h-3.5 w-3.5" /> Accept
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={mutation.isPending}
                  onClick={() => mutation.mutate({ invitationId: invitation.id, accept: false })}
                >
                  <X className="h-3.5 w-3.5" /> Decline
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 2 }).map((_, index) => (
            <Skeleton key={index} className="h-44 rounded-2xl" />
          ))}
        </div>
      ) : groups.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No family circles yet"
          description="Create your first circle, then invite the family members you would call in an emergency."
          action={<CreateGroupDialog triggerLabel="Create your first circle" />}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {groups.map((group) => (
            <Link
              key={group.id}
              to="/circles/$groupId"
              params={{ groupId: group.id }}
              className="group relative overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate font-heading text-base font-semibold">
                      {group.group_name}
                    </h2>
                    {group.is_demo && (
                      <span className="rounded-full border border-warning/30 bg-warning/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-warning">
                        Demo data
                      </span>
                    )}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                    {group.description || "No description yet."}
                  </p>
                </div>
                <StatusPill status={group.my_role} />
              </div>

              <div className="mt-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex -space-x-2">
                    {group.members.slice(0, 4).map((member) => (
                      <span
                        key={member.user_id}
                        title={member.user_full_name}
                        className="grid h-7 w-7 place-items-center rounded-full border-2 border-card bg-primary text-[10px] font-semibold text-primary-foreground"
                      >
                        {initials(member.user_full_name)}
                      </span>
                    ))}
                  </div>
                  <span className="text-[11px] text-muted-foreground">
                    {group.member_count} member{group.member_count === 1 ? "" : "s"}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-primary">
                  Open <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      <div className="mt-6">
        <Panel title="How invitations work">
          <ol className="grid gap-3 text-xs text-muted-foreground sm:grid-cols-3">
            <li className="rounded-xl border border-border bg-secondary/40 p-3">
              <span className="mb-1 block font-mono text-[10px] text-primary">01</span>
              A circle owner or administrator enters the email of someone who already has a
              TrustCircle account.
            </li>
            <li className="rounded-xl border border-border bg-secondary/40 p-3">
              <span className="mb-1 block font-mono text-[10px] text-primary">02</span>
              The invitation appears in their notifications. Only they can accept or reject it.
            </li>
            <li className="rounded-xl border border-border bg-secondary/40 p-3">
              <span className="mb-1 block font-mono text-[10px] text-primary">03</span>
              Accepting creates the membership and writes the change to the circle&rsquo;s audit
              log.
            </li>
          </ol>
        </Panel>
      </div>
    </div>
  );
}