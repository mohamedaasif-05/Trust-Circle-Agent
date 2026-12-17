import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Users } from "lucide-react";
import { toast } from "sonner";
import { addFamilyMember } from "@/lib/fns/members";
import { listGroups } from "@/lib/fns/groups";
import PageHeader from "@/components/common/PageHeader";
import PageTransition from "@/components/common/PageTransition";
import Panel from "@/components/common/Panel";
import MemberForm from "@/components/members/MemberForm";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/_authed/members/new")({
  validateSearch: (search) => ({
    groupId: typeof search.groupId === "string" ? search.groupId : undefined,
  }),
  head: () => ({ meta: [{ title: "Add a Family Member · TrustCircle" }] }),
  component: AddMemberPage,
});

function AddMemberPage() {
  const { groupId } = Route.useSearch();
  const navigate = useNavigate();
  const fetchGroups = useServerFn(listGroups);
  const add = useServerFn(addFamilyMember);

  const { data, isLoading } = useQuery({ queryKey: ["groups"], queryFn: () => fetchGroups() });
  const groups = data?.groups ?? [];

  const mutation = useMutation({
    mutationFn: (payload) => add({ data: payload }),
    onSuccess: (result) => {
      toast.success(`${result.full_name} was added to your circle`);
      navigate({ to: "/members/$memberId", params: { memberId: result.id } });
    },
  });

  return (
    <PageTransition>
      <Link
        to="/circles"
        className="mb-4 inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> My Trust Circle
      </Link>

      <PageHeader
        title="Add a Family Member"
        description="Add your trusted family members to build your TrustCircle."
      />

      {isLoading ? (
        <Skeleton className="h-[520px] rounded-xl" />
      ) : groups.length === 0 ? (
        <Panel title="You need a circle first">
          <p className="text-sm text-muted-foreground">
            Family members belong to a circle. Create one, then add the people you trust.
          </p>
          <Button asChild className="mt-4 gap-2">
            <Link to="/circles">
              <Users className="h-4 w-4" /> Go to My Trust Circle
            </Link>
          </Button>
        </Panel>
      ) : (
        <MemberForm
          mode="create"
          groups={groups}
          defaultGroupId={groupId || groups[0]?.id}
          busy={mutation.isPending}
          serverError={mutation.error?.message || ""}
          onSubmit={(payload) => mutation.mutate(payload)}
        />
      )}
    </PageTransition>
  );
}