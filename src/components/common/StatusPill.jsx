import { cn } from "@/lib/utils";

const NEUTRAL = "border-border bg-muted text-muted-foreground";
const SUCCESS = "border-success/30 bg-success/10 text-success";
const WARNING = "border-warning/30 bg-warning/10 text-warning";
const DANGER = "border-destructive/30 bg-destructive/10 text-destructive";
const BRAND = "border-primary/30 bg-primary/10 text-primary";
const ACCENT = "border-secondary-foreground/30 bg-secondary text-secondary-foreground";

const styles = {
  pending: WARNING,
  verified: SUCCESS,
  accepted: SUCCESS,
  active: SUCCESS,
  resolved: SUCCESS,
  rejected: DANGER,
  removed: DANGER,
  expired: NEUTRAL,
  cancelled: NEUTRAL,
  closed: NEUTRAL,
  left: NEUTRAL,
  submitted: BRAND,
  under_review: WARNING,
  owner: ACCENT,
  admin: BRAND,
  member: NEUTRAL,
  demo: NEUTRAL,
};

const dots = {
  pending: "bg-warning",
  verified: "bg-success",
  accepted: "bg-success",
  active: "bg-success",
  resolved: "bg-success",
  rejected: "bg-destructive",
  removed: "bg-destructive",
  expired: "bg-muted-foreground/50",
  cancelled: "bg-muted-foreground/50",
  closed: "bg-muted-foreground/50",
  left: "bg-muted-foreground/50",
  submitted: "bg-primary",
  under_review: "bg-warning",
  owner: "bg-secondary-foreground",
  admin: "bg-primary",
  member: "bg-muted-foreground/50",
  demo: "bg-muted-foreground/50",
};

export default function StatusPill({ status, className }) {
  const key = String(status || "").toLowerCase();
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider",
        styles[key] || NEUTRAL,
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", dots[key] || "bg-muted-foreground/50")} />
      {String(status || "unknown").replace(/_/g, " ")}
    </span>
  );
}