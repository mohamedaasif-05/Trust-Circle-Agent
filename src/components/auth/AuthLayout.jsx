import { ShieldCheck } from "lucide-react";
import FullscreenToggle from "@/components/common/FullscreenToggle";

// Full-screen card shared by the auth pages. Dark, centered, minimal.
export function AuthLayout({ title, subtitle, footer, children }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] text-foreground">
      <div className="pointer-events-none absolute inset-0 grid-fade opacity-30" />
      <div className="pointer-events-none absolute -top-32 left-1/2 h-72 w-[36rem] -translate-x-1/2 rounded-full bg-primary/20 blur-[110px]" />

      <div className="absolute right-4 top-4 z-10">
        <FullscreenToggle />
      </div>

      <div className="relative w-full max-w-md">
        <div className="mb-7 text-center">
          <div className="mb-4 inline-flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary shadow-lg shadow-primary/25">
              <ShieldCheck className="h-5 w-5 text-primary-foreground" strokeWidth={2.2} aria-hidden="true" />
            </span>
            <span className="font-heading text-lg font-semibold tracking-tight">TrustCircle</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>}
        </div>
        <div className="rounded-2xl border border-border bg-card p-7 text-card-foreground shadow-2xl shadow-black/40">
          {children}
        </div>
        {footer && <p className="mt-6 text-center text-sm text-muted-foreground">{footer}</p>}
      </div>
    </div>
  );
}