import { cn } from "@/lib/utils";

const tones = {
  default: { ring: "bg-secondary", icon: "text-muted-foreground" },
  verified: { ring: "bg-success/10", icon: "text-success" },
  danger: { ring: "bg-destructive/10", icon: "text-destructive" },
  warn: { ring: "bg-warning/10", icon: "text-warning" },
  accent: { ring: "bg-accent", icon: "text-accent-foreground" },
};

export default function StatCard({ label, value, icon: Icon, tone = "default", hint, onClick }) {
  const style = tones[tone] || tones.default;
  const Wrapper = onClick ? "button" : "div";
  return (
    <Wrapper
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={cn(
        "relative overflow-hidden rounded-2xl border border-border bg-card p-4 text-left shadow-sm transition-all",
        onClick && "hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
          {label}
        </p>
        {Icon && (
          <span className={cn("grid h-8 w-8 place-items-center rounded-lg", style.ring)}>
            <Icon className={cn("h-4 w-4", style.icon)} />
          </span>
        )}
      </div>
      <p className="mt-2.5 font-heading text-2xl font-semibold tabular-nums text-foreground">
        {value}
      </p>
      {hint && <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p>}
    </Wrapper>
  );
}