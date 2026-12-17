import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Flag, Loader2, Paperclip } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { createReport } from "@/lib/fns/scam";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import Panel from "@/components/common/Panel";

const selectClass =
  "h-10 w-full rounded-xl border border-input bg-background/60 px-3 text-sm text-foreground outline-none transition-colors focus:border-primary/60";

const categories = [
  ["impersonation", "Fake family member impersonation"],
  ["fake_emergency", "Fake emergency money request"],
  ["suspicious_call", "Suspicious phone call"],
  ["suspicious_message", "Suspicious message"],
  ["fake_social_account", "Fake social media account"],
  ["account_takeover", "Account impersonation / takeover"],
  ["other", "Other suspicious activity"],
];

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = ["image/png", "image/jpeg", "image/webp", "application/pdf"];

export default function ReportForm({ circles }) {
  const [groupId, setGroupId] = useState("");
  const [category, setCategory] = useState("impersonation");
  const [description, setDescription] = useState("");
  const [incidentDate, setIncidentDate] = useState("");
  const [relatedMember, setRelatedMember] = useState("");
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);

  const create = useServerFn(createReport);
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (payload) => create({ data: payload }),
    onSuccess: (result) => {
      toast.success(`Report ${result.reference} submitted`);
      setDescription("");
      setIncidentDate("");
      setRelatedMember("");
      setFile(null);
      setError("");
      queryClient.invalidateQueries();
    },
    onError: (err) => setError(err?.message || "Could not submit the report."),
  });

  const onPickFile = (event) => {
    const picked = event.target.files?.[0] || null;
    setError("");
    if (!picked) {
      setFile(null);
      return;
    }
    if (!ALLOWED.includes(picked.type)) {
      setError("Evidence must be a PNG, JPG, WEBP image or a PDF.");
      return;
    }
    if (picked.size > MAX_BYTES) {
      setError("Evidence must be 5 MB or smaller.");
      return;
    }
    setFile(picked);
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (description.trim().length < 10) {
      setError("Describe what happened.");
      return;
    }
    let evidenceFile;
    let evidenceFileName;
    try {
      if (file) {
        setUploading(true);
        const result = await base44.integrations.Core.UploadPrivateFile({ file });
        evidenceFile = result.file_uri;
        evidenceFileName = file.name;
      }
    } catch {
      setUploading(false);
      setError("The evidence file could not be uploaded. Try again without it.");
      return;
    }
    setUploading(false);
    mutation.mutate({
      groupId: groupId || undefined,
      scamCategory: category,
      description: description.trim(),
      incidentDate: incidentDate || undefined,
      relatedMemberName: relatedMember.trim() || undefined,
      evidenceFile,
      evidenceFileName,
    });
  };

  const busy = uploading || mutation.isPending;

  return (
    <Panel
      title="Report a scam"
      description="Reports get a reference number. Evidence stays private and is only shared with circle administrators."
    >
      <form className="space-y-4" onSubmit={submit}>
        <div className="space-y-1.5">
          <Label htmlFor="report-category">What happened?</Label>
          <select
            id="report-category"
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
          <Label htmlFor="report-description">Description</Label>
          <Textarea
            id="report-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What was said, what was asked for, and how you noticed it was not real."
            rows={4}
            maxLength={2000}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="report-date">Date of incident</Label>
            <Input
              id="report-date"
              type="date"
              value={incidentDate}
              onChange={(event) => setIncidentDate(event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="report-member">Related family member (optional)</Label>
            <Input
              id="report-member"
              value={relatedMember}
              onChange={(event) => setRelatedMember(event.target.value)}
              placeholder="Who was impersonated?"
              maxLength={80}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="report-circle">Family circle (optional)</Label>
          <select
            id="report-circle"
            className={selectClass}
            value={groupId}
            onChange={(event) => setGroupId(event.target.value)}
          >
            <option value="">Not tied to a circle</option>
            {circles.map((circle) => (
              <option key={circle.group_id} value={circle.group_id}>
                {circle.group_name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="report-evidence">Evidence (optional)</Label>
          <label
            htmlFor="report-evidence"
            className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-white/15 bg-background/40 px-3 py-2.5 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
          >
            <Paperclip className="h-4 w-4" />
            {file ? file.name : "Attach a screenshot or PDF (max 5 MB)"}
          </label>
          <input
            id="report-evidence"
            type="file"
            accept="image/png,image/jpeg,image/webp,application/pdf"
            className="hidden"
            onChange={onPickFile}
          />
          <p className="text-[11px] text-muted-foreground">
            Stored privately — only you and your circle administrators can open it.
          </p>
        </div>

        {error && (
          <p className="rounded-lg border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-xs text-rose-200">
            {error}
          </p>
        )}

        <Button type="submit" className="w-full gap-2" disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Flag className="h-4 w-4" />}
          Submit report
        </Button>
      </form>
    </Panel>
  );
}