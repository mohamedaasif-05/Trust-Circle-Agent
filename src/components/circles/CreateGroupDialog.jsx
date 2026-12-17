import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Plus, Users } from "lucide-react";
import { toast } from "sonner";
import { createGroup } from "@/lib/fns/groups";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

export default function CreateGroupDialog({ onCreated, triggerLabel = "Create circle" }) {
  const [open, setOpen] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const create = useServerFn(createGroup);
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (payload) => create({ data: payload }),
    onSuccess: (result) => {
      toast.success("Family circle created");
      queryClient.invalidateQueries();
      setOpen(false);
      setGroupName("");
      setDescription("");
      setError("");
      onCreated?.(result);
    },
    onError: (err) => setError(err?.message || "Could not create the circle."),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-2">
          <Plus className="h-4 w-4" /> {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" /> New family circle
          </DialogTitle>
          <DialogDescription>
            A circle is the private group where invitations, verification requests and emergency
            confirmations happen.
          </DialogDescription>
        </DialogHeader>

        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            setError("");
            if (groupName.trim().length < 2) {
              setError("Give your circle a name.");
              return;
            }
            mutation.mutate({ group_name: groupName.trim(), description: description.trim() });
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="group-name">Circle name</Label>
            <Input
              id="group-name"
              value={groupName}
              onChange={(event) => setGroupName(event.target.value)}
              placeholder="e.g. The Sharma family"
              maxLength={60}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="group-description">Description (optional)</Label>
            <Textarea
              id="group-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Who is in this circle and what you use it for"
              rows={3}
              maxLength={300}
            />
          </div>

          {error && (
            <p className="rounded-lg border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-xs text-rose-200">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create circle
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}