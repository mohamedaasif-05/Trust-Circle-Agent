import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { createVerification } from "@/lib/fns/verification";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

// Sends a single-use identity verification request to a member's linked account.
export default function SendVerificationDialog({ member, groupId, variant = "outline", size = "sm" }) {
  const queryClient = useQueryClient();
  const send = useServerFn(createVerification);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  const mutation = useMutation({
    mutationFn: (payload) => send({ data: payload }),
    onSuccess: () => {
      toast.success(`Verification request sent to ${member.full_name}`);
      setOpen(false);
      setReason("");
      setError("");
      queryClient.invalidateQueries({ queryKey: ["members"] });
      queryClient.invalidateQueries({ queryKey: ["member"] });
      queryClient.invalidateQueries({ queryKey: ["verifications"] });
    },
    onError: (err) => setError(err?.message || "The request could not be sent."),
  });

  const linked = Boolean(member.user_id);

  return (
    <Dialog open={open} onOpenChange={(next) => (mutation.isPending ? null : setOpen(next))}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant={variant}
          size={size}
          className="gap-1.5"
          disabled={!linked}
          title={linked ? "Send a verification request" : "Invite them to TrustCircle first"}
        >
          <Send className="h-3.5 w-3.5" /> Verify
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Verify {member.full_name}</DialogTitle>
          <DialogDescription>
            They will confirm this request from their own TrustCircle account. The request expires
            after 24 hours and can be answered once.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            setError("");
            if (reason.trim().length < 5) {
              setError("Explain what you need confirmed (at least 5 characters).");
              return;
            }
            mutation.mutate({
              groupId,
              recipientId: member.user_id,
              reason: reason.trim(),
            });
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor={`reason-${member.id}`}>What do you need confirmed?</Label>
            <Textarea
              id={`reason-${member.id}`}
              rows={3}
              maxLength={400}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Please confirm you asked me to transfer money today."
            />
          </div>
          {error && (
            <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="submit" className="w-full gap-2" disabled={mutation.isPending}>
              {mutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Send request
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}