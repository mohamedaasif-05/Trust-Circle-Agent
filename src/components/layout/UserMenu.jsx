import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { LogOut, Settings, ShieldCheck, User } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { getSession } from "@/lib/fns/account";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Image } from "@/components/ui/image";

export default function UserMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const fetchSession = useServerFn(getSession);
  const [open, setOpen] = useState(false);
  const { data } = useQuery({
    queryKey: ["session"],
    queryFn: () => fetchSession(),
    staleTime: 5 * 60 * 1000,
  });

  const profile = data?.profile;
  const name = profile?.full_name || user?.full_name || user?.email || "Member";
  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  // Close the menu first, then navigate — the menu never lingers over the next page.
  const go = (to) => {
    setOpen(false);
    navigate({ to });
  };

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-2 rounded-[10px] border border-border bg-card py-1 pl-1 pr-3 transition-colors hover:bg-muted"
        >
          {profile?.profile_image_url ? (
            <Image
              src={profile.profile_image_url}
              alt={name}
              className="h-7 w-7 rounded-lg object-cover"
              fittingType="fill"
            />
          ) : (
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-primary text-[11px] font-semibold text-primary-foreground">
              {initials || "TC"}
            </span>
          )}
          <span className="hidden max-w-[120px] truncate text-xs font-medium sm:block">{name}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="space-y-0.5">
          <p className="truncate text-sm font-semibold">{name}</p>
          <p className="truncate text-[11px] font-normal text-muted-foreground">{user?.email}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={(event) => {
            event.preventDefault();
            go("/profile");
          }}
        >
          <User className="mr-2 h-4 w-4" /> Profile
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={(event) => {
            event.preventDefault();
            go("/security-settings");
          }}
        >
          <Settings className="mr-2 h-4 w-4" /> Security settings
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={(event) => {
            event.preventDefault();
            go("/demo");
          }}
        >
          <ShieldCheck className="mr-2 h-4 w-4" /> Demo mode
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => logout()}>
          <LogOut className="mr-2 h-4 w-4" /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}