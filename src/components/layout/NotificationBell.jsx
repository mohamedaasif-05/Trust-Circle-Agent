import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Bell, CheckCheck } from "lucide-react";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/fns/notifications";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const tone = {
  verification_request: "bg-amber-400",
  emergency_request: "bg-rose-400",
  invitation: "bg-primary",
  security_alert: "bg-amber-400",
  scam_report_update: "bg-emerald-400",
};

export default function NotificationBell() {
  const fetchNotifications = useServerFn(listNotifications);
  const markRead = useServerFn(markNotificationRead);
  const markAll = useServerFn(markAllNotificationsRead);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { data } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => fetchNotifications(),
    refetchInterval: 30000,
  });

  const unread = data?.unread ?? 0;
  const items = (data?.items ?? []).slice(0, 6);

  const openNotification = async (notification) => {
    if (!notification.is_read) {
      await markRead({ data: { id: notification.id } });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    }
    if (notification.related_page) navigate({ to: notification.related_page });
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="relative grid h-9 w-9 place-items-center rounded-xl border border-border bg-card text-muted-foreground transition-colors hover:text-foreground"
          aria-label="Notifications"
        >
          <Bell className="h-4 w-4" />
          {unread > 0 && (
            <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-destructive-foreground">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[340px] p-0">
        <div className="flex items-center justify-between border-b border-white/8 px-4 py-3">
          <p className="text-sm font-semibold">Notifications</p>
          {unread > 0 && (
            <button
              type="button"
              onClick={async () => {
                await markAll();
                queryClient.invalidateQueries({ queryKey: ["notifications"] });
                queryClient.invalidateQueries({ queryKey: ["dashboard"] });
              }}
              className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
            >
              <CheckCheck className="h-3.5 w-3.5" /> Mark all read
            </button>
          )}
        </div>

        <div className="max-h-[320px] overflow-y-auto">
          {items.length === 0 && (
            <p className="px-4 py-8 text-center text-xs text-muted-foreground">
              Nothing yet. Invitations and verification requests land here.
            </p>
          )}
          {items.map((notification) => (
            <button
              key={notification.id}
              type="button"
              onClick={() => openNotification(notification)}
              className={cn(
                "flex w-full items-start gap-3 border-b border-white/5 px-4 py-3 text-left transition-colors hover:bg-white/5",
                !notification.is_read && "bg-primary/5",
              )}
            >
              <span
                className={cn(
                  "mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full",
                  notification.is_read
                    ? "bg-muted-foreground/30"
                    : tone[notification.notification_type] || "bg-primary",
                )}
              />
              <span className="min-w-0">
                <span className="block truncate text-xs font-semibold">{notification.title}</span>
                <span className="mt-0.5 block line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                  {notification.message}
                </span>
              </span>
            </button>
          ))}
        </div>

        <div className="p-2">
          <Button
            variant="ghost"
            className="w-full text-xs"
            onClick={() => navigate({ to: "/notifications" })}
          >
            View all notifications
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}