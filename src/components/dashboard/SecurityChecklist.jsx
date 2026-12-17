import { Link } from "@tanstack/react-router";
import { ArrowRight, Check } from "lucide-react";
import { cn } from "@/lib/utils";

export default function SecurityChecklist({ items }) {
  const done = items.filter((item) => item.done).length;
  const percent = Math.round((done / items.length) * 100);

  return (
    <div>
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">Circle readiness</span>
        <span className="font-semibold tabular-nums">{percent}%</span>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/8">
        <div
          className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-all duration-500"
          style={{ width: `${percent}%` }}
        />
      </div>

      <ul className="mt-4 space-y-1">
        {items.map((item) => (
          <li key={item.key}>
            <Link
              to={item.page}
              className="group flex items-start gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-white/5"
            >
              <span
                className={cn(
                  "mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border transition-colors",
                  item.done
                    ? "border-emerald-400/40 bg-emerald-400/20 text-emerald-300"
                    : "border-white/15 bg-white/5 text-transparent",
                )}
              >
                <Check className="h-3 w-3" strokeWidth={3} />
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    "block text-xs font-medium",
                    item.done ? "text-muted-foreground line-through" : "text-foreground",
                  )}
                >
                  {item.label}
                </span>
                {!item.done && (
                  <span className="mt-0.5 block text-[11px] leading-relaxed text-muted-foreground">
                    {item.hint}
                  </span>
                )}
              </span>
              <ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-muted-foreground/0 transition-colors group-hover:text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}