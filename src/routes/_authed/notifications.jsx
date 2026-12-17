import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bell, CheckCheck } from "lucide-react";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/fns/notifications";
import { formatDateTime, labelize } from "@/lib/format";
import PageHeader from "@/components/common/PageHeader";
import Panel from "@/components/common/Panel";
import EmptyState from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/notifications")({
  head: () => ({ meta: [{ title: "Notifications · TrustCircle" }] }),
  component: NotificationsPage,
});

function NotificationsPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const fetchNotifications = useServerFn(listNotifications);
  const markRead = useServerFn(markNotificationRead);
  const markAll = useServerFn(markAllNotificationsRead);

  const { data, isLoading } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => fetchNotifications(),
  });

  const readMutation = useMutation({
    mutationFn: (payload) => markRead({ data: payload }),
    onSuccess: () => queryClient.invalidateQueries(),
  });
  const readAllMutation = useMutation({
    mutationFn: () => markAll(),
    onSuccess: () => queryClient.invalidateQueries(),
  });

  const items = data?.items ?? [];
  const unread = data?.unread ?? 0;

  return (
    <div>
      <PageHeader
        title="Notification center"
        description="Invitations, verification requests, emergency confirmations and report updates."
        action={
          unread > 0 && (
            <Button
              size="sm"
              variant="secondary"
              className="gap-2"
              disabled={readAllMutation.isPending}
              onClick={() => readAllMutation.mutate()}
            >
              <CheckCheck className="h-4 w-4" /> Mark all read ({unread})
            </Button>
          )
        }
      />

      <Panel bodyClassName="p-0">
        {isLoading ? (
          <div className="p-5">
            <Skeleton className="h-48 rounded-xl" />
          </div>
        ) : items.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={Bell}
              title="No notifications"
              description="When someone invites you or asks you to confirm something, it lands here."
            />
          </div>
        ) : (
          <ul className="divide-y divide-white/5">
            {items.map((notification) => (
              <li key={notification.id}>
                <button
                  type="button"
                  onClick={async () => {
                    if (!notification.is_read) {
                      await readMutation.mutateAsync({ id: notification.id });
                    }
                    if (notification.related_page) navigate({ to: notification.related_page });
                  }}
                  className={cn(
                    "flex w-full items-start gap-3 px-5 py-4 text-left transition-colors hover:bg-white/5",
                    !notification.is_read && "bg-primary/5",
                  )}
                >
                  <span
                    className={cn(
                      "mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full",
                      notification.is_read ? "bg-muted-foreground/30" : "bg-primary",
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold">{notification.title}</span>
                      {!notification.is_read && (
                        <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-primary">
                          New
                        </span>
                      )}
                      {notification.is_demo && (
                        <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-amber-300">
                          Demo
                        </span>
                      )}
                    </span>
                    <span className="mt-1 block text-[11px] leading-relaxed text-muted-foreground">
                      {notification.message}
                    </span>
                    <span className="mt-1 block text-[10px] text-muted-foreground/70">
                      {labelize(notification.notification_type)} ·{" "}
                      {formatDateTime(notification.created_date)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}