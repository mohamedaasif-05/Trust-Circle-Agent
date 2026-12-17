import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Fingerprint, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { createVerification } from "@/lib/fns/verification";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import Panel from "@/components/common/Panel";

const selectClass =
  "h-10 w-full rounded-xl border border-input bg-card px-3 text-sm text-foreground outline-none transition-colors focus:border-primary/60";

export default function VerificationForm({ circles }) {
  const [groupId, setGroupId] = useState(circles[0]?.group_id ?? "");
  const [recipientId, setRecipientId] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const create = useServerFn(createVerification);
  const queryClient = useQueryClient();

  const activeCircle = circles.find((circle) => circle.group_id === groupId);
  const members = activeCircle?.members ?? [];

  useEffect(() => {
    setRecipientId(members[0]?.user_id ?? "");
  }, [groupId, circles.length]);

  const mutation = useMutation({
    mutationFn: (payload) => create({ data: payload }),
    onSuccess: (result) => {
      toast.success(`Verification request ${result.reference} sent`);
      setReason("");
      setError("");
      queryClient.invalidateQueries();
    },
    onError: (err) => setError(err?.message || "Could not create the request."),
  });

  const disabled = !circles.length || !members.length;

  return (
    <Panel
      title="New verification request"
      description="Issues a single-use challenge that only the chosen member can answer."
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          setError("");
          if (!groupId || !recipientId) {
            setError("Choose a circle and a family member.");
            return;
          }
          if (reason.trim().length < 5) {
            setError("Explain what you need confirmed.");
            return;
          }
          mutation.mutate({ groupId, recipientId, reason: reason.trim() });
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="verify-circle">Family circle</Label>
          <select
            id="verify-circle"
            className={selectClass}
            value={groupId}
            onChange={(event) => setGroupId(event.target.value)}
            disabled={!circles.length}
          >
            {!circles.length && <option value="">No circles yet</option>}
            {circles.map((circle) => (
              <option key={circle.group_id} value={circle.group_id}>
                {circle.group_name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="verify-member">Family member</Label>
          <select
            id="verify-member"
            className={selectClass}
            value={recipientId}
            onChange={(event) => setRecipientId(event.target.value)}
            disabled={!members.length}
          >
            {!members.length && <option value="">No other members yet</option>}
            {members.map((member) => (
              <option key={member.user_id} value={member.user_id}>
                {member.user_full_name}
              </option>
            ))}
          </select>
          {!members.length && circles.length > 0 && (
            <p className="text-[11px] text-muted-foreground">
              Invite someone to this circle before you can verify them.
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="verify-reason">What do you need confirmed?</Label>
          <Textarea
            id="verify-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="e.g. “Did you just message me asking for a transfer?”"
            rows={3}
            maxLength={400}
          />
        </div>

        {error && (
          <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </p>
        )}

        <Button type="submit" className="w-full gap-2" disabled={disabled || mutation.isPending}>
          {mutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Fingerprint className="h-4 w-4" />
          )}
          Send verification request
        </Button>

        <div className="rounded-xl border border-border bg-secondary/40 p-3">
          <p className="flex items-center gap-2 text-[11px] font-medium">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> How the challenge works
          </p>
          <ul className="mt-2 space-y-1 text-[11px] leading-relaxed text-muted-foreground">
            <li>• A random 256-bit challenge is generated on the server.</li>
            <li>• Only its hash is stored — the challenge itself is never kept.</li>
            <li>• It expires in 24 hours and is destroyed the moment it is answered.</li>
          </ul>
        </div>
      </form>
    </Panel>
  );
}