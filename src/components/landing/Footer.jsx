import { ShieldCheck } from "lucide-react";

export default function Footer() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-8 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-primary">
            <ShieldCheck className="h-4 w-4 text-primary-foreground" strokeWidth={2.2} />
          </span>
          <span className="font-heading text-sm font-semibold text-foreground">TrustCircle</span>
          <span className="hidden sm:inline">— trust the person, not just the message.</span>
        </div>
        <p>© {new Date().getFullYear()} TrustCircle</p>
      </div>
    </footer>
  );
}