import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, Fingerprint, X } from "lucide-react";

export default function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-border">
      <div className="pointer-events-none absolute inset-0 grid-fade opacity-40" />
      <div className="pointer-events-none absolute -top-40 left-1/2 h-72 w-[40rem] -translate-x-1/2 rounded-full bg-primary/20 blur-[120px]" />

      <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-6 pb-20 pt-16 lg:grid-cols-[1.05fr_0.95fr] lg:pb-24 lg:pt-24">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Family impersonation protection
          </span>

          <h1 className="mt-6 font-heading text-[2.4rem] font-semibold leading-[1.06] tracking-tight sm:text-5xl lg:text-[3.3rem]">
            Trust the person,{" "}
            <span className="text-gradient">not just the message</span>
          </h1>

          <p className="mt-5 max-w-lg text-base leading-relaxed text-muted-foreground">
            One private place for your family to confirm who is really asking — before money or
            codes move.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              to="/register"
              className="group inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition-colors hover:bg-primary/90"
            >
              Get started
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center justify-center rounded-xl border border-border bg-card px-6 py-3.5 text-sm font-semibold transition-colors hover:bg-secondary"
            >
              Log in
            </Link>
          </div>

          <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
            {["One-time challenges", "Private evidence", "Full audit trail"].map((item) => (
              <span key={item} className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-400" /> {item}
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-2xl shadow-black/40">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
              <Fingerprint className="h-3.5 w-3.5 text-primary" />
              Identity verification
            </div>
            <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
              Pending
            </span>
          </div>

          <div className="mt-4 rounded-xl border border-border bg-secondary/40 p-4">
            <p className="text-sm font-medium">Is this really you?</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              &ldquo;Dad asked for ₹45,000 for an emergency transfer. Please confirm it&rsquo;s
              really you.&rdquo;
            </p>
            <div className="mt-3 flex items-center gap-2 text-[11px] text-muted-foreground">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-accent text-[9px] font-semibold text-accent-foreground">
                A
              </span>
              Requested by Aanya · 2 min ago
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-400/10 py-2.5 text-xs font-semibold text-emerald-300">
              <Check className="h-4 w-4" /> Confirm
            </div>
            <div className="flex items-center justify-center gap-2 rounded-xl border border-rose-400/30 bg-rose-400/10 py-2.5 text-xs font-semibold text-rose-300">
              <X className="h-4 w-4" /> Reject
            </div>
          </div>

          <p className="mt-4 text-center text-[11px] text-muted-foreground">
            Single use · Expires in 24h · Logged to the audit trail
          </p>
        </div>
      </div>
    </section>
  );
}