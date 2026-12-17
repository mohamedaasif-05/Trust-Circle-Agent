import { useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, ArrowLeft, Lock, ShieldCheck, Smartphone, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { getSession, requestAccountDeletion } from "@/lib/fns/account";
import { formatDate } from "@/lib/format";
import PageHeader from "@/components/common/PageHeader";
import PageTransition from "@/components/common/PageTransition";
import Panel from "@/components/common/Panel";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/_authed/security-settings")({
  head: () => ({ meta: [{ title: "Security settings · TrustCircle" }] }),
  component: SecuritySettingsPage,
});

function SecuritySettingsPage() {
  const fetchSession = useServerFn(getSession);
  const requestDeletion = useServerFn(requestAccountDeletion);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const { data, isLoading } = useQuery({
    queryKey: ["session"],
    queryFn: () => fetchSession(),
    staleTime: 5 * 60 * 1000,
  });

  const deletionMutation = useMutation({
    mutationFn: () => requestDeletion(),
    onSuccess: () => toast.success("Deletion request recorded"),
    onError: (err) => toast.error(err?.message || "Could not record the request."),
  });

  if (isLoading) return <Skeleton className="h-[420px] rounded-xl" />;

  const profile = data?.profile;

  return (
    <PageTransition>
      <Link
        to="/profile"
        className="mb-4 inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Profile
      </Link>

      <PageHeader
        title="Security settings"
        description="How your account is protected, and what TrustCircle does with your data."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Session security">
          <ul className="space-y-2.5 text-sm leading-relaxed text-muted-foreground">
            <li className="flex gap-2">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-success" />
              Sign out on shared devices. Sessions are tied to your account, not to a circle.
            </li>
            <li className="flex gap-2">
              <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-success" />
              Use a device passcode or biometric lock — a verification response is only as strong as
              the account answering it.
            </li>
            <li className="flex gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />
              If you suspect your account is compromised, tell your circle out loud and change your
              password before responding to any request.
            </li>
          </ul>
          <p className="mt-4 text-xs text-muted-foreground">
            To change your password, sign out and use{" "}
            <Link to="/forgot-password" className="font-medium text-primary hover:underline">
              Forgot password
            </Link>
            .
          </p>
        </Panel>

        <Panel title="Privacy">
          <ul className="space-y-2 text-sm leading-relaxed text-muted-foreground">
            <li>• Verification challenges are stored only as SHA-256 hashes.</li>
            <li>• Evidence files are stored privately and served through short-lived signed links.</li>
            <li>• Circle data is only visible to members of that circle.</li>
            <li>• Family member details are readable only inside their circle.</li>
            <li>• Audit entries can only be created by the server, never edited by a user.</li>
          </ul>
        </Panel>

        <Panel title="Account deletion" className="lg:col-span-2">
          <p className="text-sm leading-relaxed text-muted-foreground">
            Deleting your account removes your access and your memberships. Requests you created
            remain in your circle&rsquo;s audit history, because that record protects the people who
            relied on it.
          </p>
          {profile?.deletion_requested ? (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-warning">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              Deletion requested on {formatDate(profile.deletion_requested_date)}. Contact your
              workspace administrator to finish removing the account.
            </div>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              className="mt-4 gap-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
              disabled={deletionMutation.isPending}
              onClick={() => {
                if (window.confirm("Request deletion of your TrustCircle account?")) {
                  deletionMutation.mutate();
                }
              }}
            >
              <Trash2 className="h-4 w-4" /> Request account deletion
            </Button>
          )}
        </Panel>
      </div>
    </PageTransition>
  );
}