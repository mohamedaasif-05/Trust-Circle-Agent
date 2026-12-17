import { useState } from "react";
import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Crown, Loader2, LogOut, Mail, Trash2, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import {
  cancelInvitation,
  getGroup,
  inviteMember,
  leaveGroup,
  removeMember,
  setMemberRole,
} from "@/lib/fns/groups";
import { getFamilyMembers } from "@/lib/fns/members";
import { formatDate, formatDateTime, initials } from "@/lib/format";
import PageHeader from "@/components/common/PageHeader";
import PageTransition from "@/components/common/PageTransition";
import Panel from "@/components/common/Panel";
import StatusPill from "@/components/common/StatusPill";
import EmptyState from "@/components/common/EmptyState";
import MemberCard from "@/components/members/MemberCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/_authed/circles/$groupId")({
  head: () => ({ meta: [{ title: "My Trust Circle · TrustCircle" }] }),
  component: CircleDetailPage,
});

const selectClass =
  "h-9 rounded-lg border border-input bg-card px-2 text-xs text-foreground outline-none focus:border-primary";

function CircleDetailPage() {
  const { groupId } = useParams({ from: "/_authed/circles/$groupId" });
  const queryClient = useQueryClient();
  const fetchGroup = useServerFn(getGroup);
  const fetchMembers = useServerFn(getFamilyMembers);
  const invite = useServerFn(inviteMember);
  const cancel = useServerFn(cancelInvitation);
  const changeRole = useServerFn(setMemberRole);
  const remove = useServerFn(removeMember);
  const leave = useServerFn(leaveGroup);

  const [email, setEmail] = useState("");
  const [formError, setFormError] = useState("");

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["group", groupId],
    queryFn: () => fetchGroup({ data: { groupId } }),
    staleTime: 60_000,
  });

  const membersQuery = useQuery({
    queryKey: ["members", groupId],
    queryFn: () => fetchMembers({ data: { groupId } }),
    staleTime: 60_000,
  });

  const inviteMutation = useMutation({
    mutationFn: (payload) => invite({ data: payload }),
    onSuccess: () => {
      toast.success("Invitation sent");
      setEmail("");
      setFormError("");
      queryClient.invalidateQueries({ queryKey: ["group", groupId] });
    },
    onError: (err) => setFormError(err?.message || "Could not send the invitation."),
  });

  const actionMutation = useMutation({
    mutationFn: ({ action, payload }) => action({ data: payload }),
    onSuccess: () => {
      toast.success("Circle updated");
      queryClient.invalidateQueries({ queryKey: ["group", groupId] });
    },
    onError: (err) => toast.error(err?.message || "That action could not be completed."),
  });

  if (isLoading) return <Skeleton className="h-96 rounded-xl" />;

  if (isError) {
    return (
      <Panel title="This circle could not be opened">
        <p className="text-sm text-muted-foreground">{error?.message || "Something went wrong."}</p>
        <Button asChild variant="secondary" className="mt-4">
          <Link to="/circles">Back to My Trust Circle</Link>
        </Button>
      </Panel>
    );
  }

  const { group, members, invitations, my_role, my_user_id } = data;
  const familyMembers = membersQuery.data?.members ?? [];
  const isOwner = my_role === "owner";
  const isAdmin = my_role === "owner" || my_role === "admin";

  return (
    <PageTransition>
      <Link
        to="/circles"
        className="mb-4 inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> All circles
      </Link>

      <PageHeader
        title={group.group_name}
        description={group.description || "No description yet."}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild size="sm" className="gap-1.5">
              <Link to="/members/new" search={{ groupId }}>
                <UserPlus className="h-4 w-4" /> Add member
              </Link>
            </Button>
            <StatusPill status={my_role} />
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <div className="space-y-4">
          <Panel
            title={`Family members (${familyMembers.length})`}
            description="The people in this circle, with the contact details you keep for them."
          >
            {membersQuery.isLoading ? (
              <Skeleton className="h-40 rounded-lg" />
            ) : familyMembers.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No family members yet"
                description="Add the people you trust so requests and verification have somewhere to go."
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {familyMembers.map((member) => (
                  <MemberCard key={member.id} member={member} groupId={groupId} />
                ))}
              </div>
            )}
          </Panel>

          <Panel
            title={`Circle access (${members.length})`}
            description="Accounts that can sign in and respond. Roles decide who can invite and remove."
          >
            <div className="space-y-2">
              {members.map((member) => (
                <div
                  key={member.id}
                  className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/40 p-3"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
                    {initials(member.user_full_name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 truncate text-sm font-medium">
                      {member.user_full_name}
                      {member.role === "owner" && <Crown className="h-3 w-3 text-warning" />}
                      {member.user_id === my_user_id && (
                        <span className="text-[11px] font-normal text-muted-foreground">(you)</span>
                      )}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{member.user_email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusPill status={member.role} />
                    {isOwner && member.role !== "owner" && (
                      <select
                        className={selectClass}
                        value={member.role}
                        onChange={(event) =>
                          actionMutation.mutate({
                            action: changeRole,
                            payload: { groupId, memberUserId: member.user_id, role: event.target.value },
                          })
                        }
                      >
                        <option value="member">Member</option>
                        <option value="admin">Administrator</option>
                      </select>
                    )}
                    {isAdmin &&
                      member.role !== "owner" &&
                      member.user_id !== my_user_id &&
                      (member.role !== "admin" || isOwner) && (
                        <button
                          type="button"
                          title="Remove from circle"
                          onClick={() => {
                            if (window.confirm(`Remove ${member.user_full_name} from this circle?`)) {
                              actionMutation.mutate({
                                action: remove,
                                payload: { groupId, memberUserId: member.user_id },
                              });
                            }
                          }}
                          className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>

        <div className="space-y-4">
          {isAdmin && (
            <Panel
              title="Invite to the circle"
              description="Anyone with an email address can be invited — no account needed."
            >
              <form
                className="space-y-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  setFormError("");
                  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
                    setFormError("Enter a valid email address.");
                    return;
                  }
                  inviteMutation.mutate({ groupId, email: email.trim() });
                }}
              >
                <div className="space-y-1.5">
                  <Label htmlFor="invite-email">Email address</Label>
                  <Input
                    id="invite-email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="family@example.com"
                  />
                </div>
                {formError && (
                  <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-destructive">
                    {formError}
                  </p>
                )}
                <Button type="submit" className="w-full gap-2" disabled={inviteMutation.isPending}>
                  {inviteMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <UserPlus className="h-4 w-4" />
                  )}
                  Send invitation
                </Button>
              </form>

              <div className="mt-4 border-t border-border pt-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  Pending invitations
                </p>
                {invitations.length === 0 ? (
                  <p className="mt-2 text-xs text-muted-foreground">No invitations waiting.</p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {invitations.map((invitation) => (
                      <div
                        key={invitation.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium">{invitation.invitee_email}</p>
                          <p className="text-[11px] text-muted-foreground">
                            Expires {formatDateTime(invitation.expiration_date)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            actionMutation.mutate({
                              action: cancel,
                              payload: { invitationId: invitation.id },
                            })
                          }
                          className="shrink-0 text-[11px] text-muted-foreground transition-colors hover:text-destructive"
                        >
                          Cancel
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Panel>
          )}

          <Panel title="Circle details">
            <dl className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Created</dt>
                <dd>{formatDate(group.created_date)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Your role</dt>
                <dd className="capitalize">{my_role}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Members</dt>
                <dd>{familyMembers.length}</dd>
              </div>
            </dl>

            <div className="mt-4 border-t border-border pt-3">
              <Button
                variant="ghost"
                size="sm"
                className="w-full gap-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => {
                  if (window.confirm("Leave this circle? You will stop receiving its requests.")) {
                    actionMutation.mutate({ action: leave, payload: { groupId } });
                  }
                }}
              >
                <LogOut className="h-4 w-4" /> Leave circle
              </Button>
              <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                Owners must remove other members before leaving a circle.
              </p>
            </div>
          </Panel>

          {isAdmin && invitations.length === 0 && (
            <p className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <Mail className="h-3.5 w-3.5" /> Invitations expire after 7 days — one pending invite
              per email address.
            </p>
          )}
        </div>
      </div>
    </PageTransition>
  );
}