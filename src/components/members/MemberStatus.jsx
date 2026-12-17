import { CheckCircle2, Clock, ShieldAlert, ShieldQuestion } from "lucide-react";
import { cn } from "@/lib/utils";

const styles = {
  verified: {
    label: "Verified",
    icon: CheckCircle2,
    className: "border-emerald-500/30 bg-emerald-500/10 text-success",
  },
  pending: {
    label: "Pending",
    icon: Clock,
    className: "border-amber-500/30 bg-amber-500/10 text-warning",
  },
  failed: {
    label: "Failed",
    icon: ShieldAlert,
    className: "border-rose-500/30 bg-rose-500/10 text-destructive",
  },
  unverified: {
    label: "Not verified",
    icon: ShieldQuestion,
    className: "border-border bg-muted text-muted-foreground",
  },
};

export default function MemberStatus({ status = "unverified", className }) {
  const tone = styles[status] || styles.unverified;
  const Icon = tone.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
        tone.className,
        className,
      )}
    >
      <Icon className="h-3 w-3" /> {tone.label}
    </span>
  );
}