import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, Loader2, Siren } from "lucide-react";
import { toast } from "sonner";
import { createEmergencyRequest } from "@/lib/fns/emergency";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import Panel from "@/components/common/Panel";

const selectClass =
  "h-10 w-full rounded-xl border border-input bg-background/60 px-3 text-sm text-foreground outline-none transition-colors focus:border-primary/60";

const categories = [
  ["money_request", "Money request"],
  ["medical", "Medical emergency"],
  ["safety", "Personal safety"],
  ["travel", "Travel / stranded"],
  ["account_access", "Account access"],
  ["other", "Other"],
];

export default function EmergencyForm({ circles }) {
  const [groupId, setGroupId] = useState(circles[0]?.group_id ?? "");
  const [recipientId, setRecipientId] = useState("");
  const [category, setCategory] = useState("money_request");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [priority, setPriority] = useState("high");
  const [error, setError] = useState("");

  const create = useServerFn(createEmergencyRequest);
  const queryClient = useQueryClient();

  const activeCircle = circles.find((circle) => circle.group_id === groupId);
  const members = activeCircle?.members ?? [];

  useEffect(() => {
    setRecipientId(members[0]?.user_id ?? "");
  }, [groupId, circles.length]);

  const mutation = useMutation({
    mutationFn: (payload) => create({ data: payload }),
    onSuccess: (result) => {
      toast.success(`Emergency request ${result.reference} created`);
      setDescription("");
      setAmount("");
      setError("");
      queryClient.invalidateQueries();
    },
    onError: (err) => setError(err?.message || "Could not create the emergency request."),
  });

  return (
    <Panel
      title="Trust emergency protocol"
      description="Ask a family member to confirm an emergency inside the circle before anyone acts."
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
          if (description.trim().length < 10) {
            setError("Describe the emergency in a little more detail.");
            return;
          }
          mutation.mutate({
            groupId,
            recipientId,
            emergencyCategory: category,
            description: description.trim(),
            optionalAmount: amount ? Number(amount) : undefined,
            priority,
          });
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="em-circle">Family circle</Label>
            <select
              id="em-circle"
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
            <Label htmlFor="em-member">Confirm with</Label>
            <select
              id="em-member"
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
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="em-category">Category</Label>
            <select
              id="em-category"
              className={selectClass}
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              {categories.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="em-priority">Priority</Label>
            <select
              id="em-priority"
              className={selectClass}
              value={priority}
              onChange={(event) => setPriority(event.target.value)}
            >
              <option value="low">Low</option>
              <option value="normal">Normal</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="em-description">What is happening?</Label>
          <Textarea
            id="em-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Describe the situation in your own words"
            rows={3}
            maxLength={800}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="em-amount">Amount (optional)</Label>
          <Input
            id="em-amount"
            type="number"
            min="0"
            step="1"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder="0"
          />
          <p className="text-[11px] text-muted-foreground">
            Recorded for context only. TrustCircle never moves money.
          </p>
        </div>

        {error && (
          <p className="rounded-lg border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-xs text-rose-200">
            {error}
          </p>
        )}

        <div className="rounded-xl border border-amber-400/25 bg-amber-400/10 p-3 text-[11px] leading-relaxed text-amber-200">
          <p className="flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="h-3.5 w-3.5" /> Never transfer money based only on an
            unverified message.
          </p>
          <p className="mt-1">
            A confirmed request means the account answered — it is not a guarantee the request is
            legitimate.
          </p>
        </div>

        <Button type="submit" className="w-full gap-2" disabled={mutation.isPending}>
          {mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Siren className="h-4 w-4" />}
          Send emergency request
        </Button>
      </form>
    </Panel>
  );
}