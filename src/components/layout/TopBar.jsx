import { memo, useMemo } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronRight, Menu } from "lucide-react";
import NotificationBell from "@/components/layout/NotificationBell";
import UserMenu from "@/components/layout/UserMenu";
import ThemeToggle from "@/components/common/ThemeToggle";
import FullscreenToggle from "@/components/common/FullscreenToggle";

const labels = {
  dashboard: "Dashboard",
  circles: "My Trust Circle",
  members: "Family Members",
  verify: "Verify Identity",
  emergency: "Emergency Requests",
  reports: "Scam Reports",
  history: "History",
  audit: "Audit Log",
  notifications: "Notifications",
  profile: "Profile",
  "security-settings": "Security settings",
  demo: "Demo Mode",
};

function TopBar({ onOpenMobile }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const crumbs = useMemo(() => pathname.split("/").filter(Boolean), [pathname]);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card/95">
      <div className="mx-auto flex h-16 w-full max-w-[1160px] items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onOpenMobile}
          className="grid h-9 w-9 place-items-center rounded-lg border border-border bg-card hover:bg-muted lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-4 w-4" />
        </button>

        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
          <Link
            to="/dashboard"
            className="text-muted-foreground transition-colors hover:text-foreground"
          >
            TrustCircle
          </Link>
          {crumbs.map((crumb, index) => {
            const parent = crumbs[index - 1];
            const label =
              labels[crumb] ||
              (parent === "members" ? "Member" : parent === "circles" ? "Circle" : crumb);
            const isLast = index === crumbs.length - 1;
            const href = `/${crumbs.slice(0, index + 1).join("/")}`;
            return (
              <span key={`${crumb}-${index}`} className="flex min-w-0 items-center gap-1.5">
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" />
                {isLast ? (
                  <span className="truncate font-medium text-navy">{label}</span>
                ) : (
                  <Link
                    to={href}
                    className="truncate text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {label}
                  </Link>
                )}
              </span>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          <FullscreenToggle />
          <NotificationBell />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}

export default memo(TopBar);