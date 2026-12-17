import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { getFamilyMemberDetails, updateFamilyMember } from "@/lib/fns/members";
import PageHeader from "@/components/common/PageHeader";
import PageTransition from "@/components/common/PageTransition";
import Panel from "@/components/common/Panel";
import MemberForm from "@/components/members/MemberForm";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/_authed/members/$memberId_/edit")({
  head: () => ({ meta: [{ title: "Edit Family Member · TrustCircle" }] }),
  component: EditMemberPage,
});

function EditMemberPage() {
  const { memberId } = Route.useParams();
  const navigate = useNavigate();
  const fetchDetails = useServerFn(getFamilyMemberDetails);
  const save = useServerFn(updateFamilyMember);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["member", memberId],
    queryFn: () => fetchDetails({ data: { memberId } }),
  });

  const mutation = useMutation({
    mutationFn: (payload) => save({ data: { memberId, ...payload } }),
    onSuccess: () => {
      toast.success("Member updated");
      navigate({ to: "/members/$memberId", params: { memberId } });
    },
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

  const { member } = data;

  return (
    <PageTransition>
      <Link
        to="/members/$memberId"
        params={{ memberId }}
        className="mb-4 inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to {member.full_name}
      </Link>

      <PageHeader
        title={`Edit ${member.full_name}`}
        description="Update this member's details. Changes are recorded in the audit log."
      />

      <MemberForm
        mode="edit"
        initial={member}
        busy={mutation.isPending}
        serverError={mutation.error?.message || ""}
        onSubmit={(payload) => mutation.mutate(payload)}
      />
    </PageTransition>
  );
}