import { useEffect } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Activity,
  ArrowLeft,
  CalendarDays,
  Loader2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { getFamilyMemberDetails, removeFamilyMember } from "@/lib/fns/members";
import { formatDate, formatDateTime } from "@/lib/format";
import MemberAvatar from "@/components/members/MemberAvatar";
import MemberStatus from "@/components/members/MemberStatus";
import SendVerificationDialog from "@/components/members/SendVerificationDialog";
import PageTransition from "@/components/common/PageTransition";
import Panel from "@/components/common/Panel";
import StatusPill from "@/components/common/StatusPill";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/_authed/members/$memberId")({
  head: () => ({ meta: [{ title: "Family Member · TrustCircle" }] }),
  component: MemberDetailsPage,
});

const titleCase = (value = "") =>
  value.replace(/_/g, " ").replace(/\b\w/g, (character) => character.toUpperCase());

function MemberDetailsPage() {
  const { memberId } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fetchDetails = useServerFn(getFamilyMemberDetails);
  const remove = useServerFn(removeFamilyMember);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["member", memberId],
    queryFn: () => fetchDetails({ data: { memberId } }),
  });

  const mutation = useMutation({
    mutationFn: () => remove({ data: { memberId } }),
    onSuccess: () => {
      toast.success("Member removed");
      queryClient.invalidateQueries({ queryKey: ["members"] });
      navigate({ to: "/circles" });
    },
    onError: (err) => toast.error(err?.message || "The member could not be removed."),
  });

  if (isLoading) return <Skeleton className="h-[560px] rounded-xl" />;

  if (isError) {
    return (
      <Panel title="This member could not be opened">
        <p className="text-sm text-muted-foreground">{error?.message || "Something went wrong."}</p>
        <Button asChild variant="secondary" className="mt-4">
          <Link to="/circles">Back to My Trust Circle</Link>
        </Button>
      </Panel>
    );
  }

  const { member, can_manage, linked, verifications, activity } = data;

  return (
    <PageTransition>
      <Link
        to="/circles/$groupId"
        params={{ groupId: member.group_id }}
        className="mb-4 inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to circle
      </Link>

      <div className="rounded-xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-start gap-4">
          <MemberAvatar uri={member.profile_photo} name={member.full_name} className="h-16 w-16" />
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-semibold tracking-tight text-navy">{member.full_name}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="rounded-full border border-border bg-muted px-2 py-0.5 font-medium">
                {titleCase(member.relationship)}
              </span>
              {member.member_id && <span>ID {member.member_id}</span>}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {member.user_id && (
              <SendVerificationDialog member={{ ...member }} groupId={member.group_id} />
            )}
            {can_manage && (
              <Button asChild variant="secondary" size="sm" className="gap-1.5">
                <Link to="/members/$memberId/edit" params={{ memberId }}>
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </Link>
              </Button>
            )}
            {can_manage && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
                disabled={mutation.isPending}
                onClick={() => {
                  if (window.confirm(`Remove ${member.full_name} from this circle?`)) mutation.mutate();
                }}
              >
                {mutation.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                Remove
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1fr]">
        <div className="space-y-4">
          <Panel title="Personal details">
            <dl className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Full name</dt>
                <dd className="truncate font-medium">{member.full_name}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Relationship</dt>
                <dd>{titleCase(member.relationship)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-1.5 text-muted-foreground">
                  <CalendarDays className="h-3.5 w-3.5" /> Date of birth
                </dt>
                <dd>{member.date_of_birth ? formatDate(member.date_of_birth) : "Not added"}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Gender</dt>
                <dd>{titleCase(member.gender)}</dd>
              </div>
            </dl>
          </Panel>

          <Panel title="Contact details">
            <dl className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-1.5 text-muted-foreground">
                  <Phone className="h-3.5 w-3.5" /> Phone
                </dt>
                <dd className="truncate">
                  {member.country_code} {member.phone_number}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-1.5 text-muted-foreground">
                  <Mail className="h-3.5 w-3.5" /> Email
                </dt>
                <dd className="truncate">{member.email}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="flex items-center gap-1.5 text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5" /> Address
                </dt>
                <dd className="max-w-[60%] text-right">{member.address || "Not added"}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Emergency contact</dt>
                <dd className="truncate">{member.emergency_contact || "Not added"}</dd>
              </div>
            </dl>
            {member.personal_note && (
              <div className="mt-4 rounded-lg border border-border bg-muted/60 p-3 text-xs leading-relaxed text-muted-foreground">
                {member.personal_note}
              </div>
            )}
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel title="Security information">
            {!linked ? (
              <p className="text-sm text-muted-foreground">
                This member is not linked to a TrustCircle account yet, so verification requests
                cannot reach them. Invite this email address from the circle page to enable it.
              </p>
            ) : (
              <>
                <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/60 px-3 py-2.5">
                  <span className="flex items-center gap-2 text-xs font-medium text-foreground">
                    <ShieldCheck className="h-4 w-4 text-primary" /> Account linked
                  </span>
                  <StatusPill
                    status={verifications[0]?.status === "rejected" ? "failed" : verifications[0]?.status || "unverified"}
                  />
                </div>

                <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  Verification history
                </p>
                {verifications.length === 0 ? (
                  <p className="mt-2 text-xs text-muted-foreground">
                    No verification requests with this member yet.
                  </p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {verifications.slice(0, 6).map((item) => (
                      <div key={item.id} className="rounded-lg border border-border px-3 py-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-xs font-medium">
                            {item.outgoing ? "Sent by them" : "Sent by you"}
                            {item.reference ? ` · ${item.reference}` : ""}
                          </p>
                          <StatusPill status={item.status} />
                        </div>
                        <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">
                          {item.reason || "No reason recorded."}
                        </p>
                        <p className="mt-1 text-[10px] text-muted-foreground">
                          {formatDateTime(item.created_date)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  Recent account activity
                </p>
                {activity.length === 0 ? (
                  <p className="mt-2 text-xs text-muted-foreground">No activity recorded.</p>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {activity.slice(0, 5).map((entry) => (
                      <li key={entry.id} className="flex items-start gap-2 text-[11px] text-muted-foreground">
                        <Activity className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
                        <span>
                          {entry.description}
                          <span className="ml-1 opacity-70">· {formatDateTime(entry.created_date)}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </Panel>
        </div>
      </div>
    </PageTransition>
  );
}