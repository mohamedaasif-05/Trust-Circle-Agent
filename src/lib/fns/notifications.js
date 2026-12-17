import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { rows, svcOf } from "@/lib/trust.server";

export const listNotifications = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const svc = svcOf(context);
    const items = rows(
      await svc.entities.Notification.filter(
        { recipient_id: context.user.id },
        { limit: 60, sort: "-created_date" },
      ),
    );
    return { items, unread: items.filter((n) => !n.is_read).length };
  });

export const markNotificationRead = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    const svc = svcOf(context);
    const record = await svc.entities.Notification.get(data.id);
    if (record.recipient_id !== context.user.id) {
      throw new Error("That notification is not yours.");
    }
    await svc.entities.Notification.update(record.id, { is_read: true });
    return { ok: true };
  });

export const markAllNotificationsRead = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const svc = svcOf(context);
    await svc.entities.Notification.updateMany(
      { recipient_id: context.user.id, is_read: false },
      { $set: { is_read: true } },
    );
    return { ok: true };
  });