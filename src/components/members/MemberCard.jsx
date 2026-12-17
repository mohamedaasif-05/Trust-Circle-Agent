import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Mail, Pencil, Phone, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { removeFamilyMember } from "@/lib/fns/members";
import MemberAvatar from "@/components/members/MemberAvatar";
import MemberStatus from "@/components/members/MemberStatus";
import SendVerificationDialog from "@/components/members/SendVerificationDialog";
import { Button } from "@/components/ui/button";

const titleCase = (value = "") =>
  value.replace(/_/g, " ").replace(/\b\w/g, (character) => character.toUpperCase());

export default function MemberCard({ member, groupId, onRemoved }) {
  const queryClient = useQueryClient();
  const remove = useServerFn(removeFamilyMember);

  const mutation = useMutation({
    mutationFn: () => remove({ data: { memberId: member.id } }),
    onSuccess: () => {
      toast.success(`${member.full_name} was removed`);
      queryClient.invalidateQueries({ queryKey: ["members"] });
      onRemoved?.();
    },
    onError: (err) => toast.error(err?.message || "The member could not be removed."),
  });

  return (
    <article className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-start gap-3">
        <MemberAvatar uri={member.profile_photo} name={member.full_name} className="h-12 w-12" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-sm font-semibold text-navy">{member.full_name}</h3>
            <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
              {titleCase(member.relationship)}
            </span>
            <MemberStatus status={member.verification_status} />
          </div>
          <div className="mt-1.5 space-y-0.5 text-xs text-muted-foreground">
            <p className="flex items-center gap-1.5 truncate">
              <Phone className="h-3 w-3 shrink-0" />
              {member.country_code} {member.phone_number}
            </p>
            <p className="flex items-center gap-1.5 truncate">
              <Mail className="h-3 w-3 shrink-0" />
              {member.email}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
        <Button asChild variant="secondary" size="sm">
          <Link to="/members/$memberId" params={{ memberId: member.id }}>
            View details
          </Link>
        </Button>
        {member.can_manage && (
          <Button asChild variant="ghost" size="sm" className="gap-1.5">
            <Link to="/members/$memberId/edit" params={{ memberId: member.id }}>
              <Pencil className="h-3.5 w-3.5" /> Edit
            </Link>
          </Button>
        )}
        {member.user_id ? (
          <SendVerificationDialog member={member} groupId={groupId} />
        ) : (
          <span className="text-[11px] text-muted-foreground">No account linked yet</span>
        )}
        {member.can_manage && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="ml-auto gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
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
    </article>
  );
}