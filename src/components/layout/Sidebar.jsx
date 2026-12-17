import { memo } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Flag,
  FlaskConical,
  Fingerprint,
  History,
  LayoutDashboard,
  ScrollText,
  ShieldCheck,
  Siren,
  User,
  Users,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

const primaryNav = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/circles", label: "My Trust Circle", icon: Users },
  { to: "/verify", label: "Verify Identity", icon: Fingerprint },
  { to: "/emergency", label: "Emergency Requests", icon: Siren },
  { to: "/reports", label: "Scam Reports", icon: Flag },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/history", label: "History", icon: History },
  { to: "/profile", label: "Profile", icon: User },
  { to: "/security-settings", label: "Security settings", icon: ShieldCheck },
];

const secondaryNav = [
  { to: "/audit", label: "Audit Log", icon: ScrollText },
  { to: "/demo", label: "Demo Mode", icon: FlaskConical },
];

function Sidebar({ collapsed, onToggle, mobileOpen, onCloseMobile }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  const navLink = (item) => {
    const active = pathname === item.to || pathname.startsWith(`${item.to}/`);
    return (
      <Link
        key={item.to}
        to={item.to}
        onClick={onCloseMobile}
        title={collapsed ? item.label : undefined}
        className={cn(
          "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
          active
            ? "bg-secondary font-semibold text-secondary-foreground"
            : "font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
        )}
      >
        <item.icon className="h-[18px] w-[18px] shrink-0" strokeWidth={active ? 2.2 : 1.9} />
        {!collapsed && <span className="truncate">{item.label}</span>}
      </Link>
    );
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-navy/30 lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex flex-col border-r border-border bg-card transition-transform duration-300 lg:translate-x-0",
          collapsed ? "w-[260px] lg:w-[84px]" : "w-[260px]",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 items-center justify-between px-4">
          <Link to="/dashboard" className="flex items-center gap-2.5 overflow-hidden">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary">
              <ShieldCheck className="h-5 w-5 text-primary-foreground" strokeWidth={2.2} />
            </span>
            {!collapsed && (
              <span className="font-heading text-base font-semibold tracking-tight text-navy">
                TrustCircle
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={onCloseMobile}
            className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted lg:hidden"
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4 pt-2">
          {primaryNav.map(navLink)}
          <div className="my-3 border-t border-border" />
          {secondaryNav.map(navLink)}
        </nav>

        <div className="border-t border-border p-3">
          <button
            type="button"
            onClick={onToggle}
            className="hidden w-full items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground lg:flex"
          >
            {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
            {!collapsed && <span>Collapse menu</span>}
          </button>
          {!collapsed && (
            <p className="mt-2 px-3 text-[10px] leading-relaxed text-muted-foreground">
              Verification confirms an account responded — never a person&rsquo;s physical
              identity.
            </p>
          )}
        </div>
      </aside>
    </>
  );
}

export default memo(Sidebar);