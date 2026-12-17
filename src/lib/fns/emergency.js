import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import {
  activeMembership,
  countOf,
  daysFromNow,
  displayName,
  expireStale,
  myGroupIds,
  notify,
  nowIso,
  reference,
  requireMember,
  rows,
  sendConfirmationEmail,
  svcOf,
  writeAudit,
} from "@/lib/trust.server";

const categories = [
  "money_request",
  "medical",
  "safety",
  "travel",
  "account_access",
  "other",
];

export const listEmergencyRequests = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ status: z.string().optional() }).optional())
  .handler(async ({ data, context }) => {
    const svc = svcOf(context);
    const me = context.user.id;
    const groupIds = await myGroupIds(svc, me);
    await expireStale(svc, "EmergencyRequest", "request_status", groupIds, "/emergency");

    const base = { $or: [{ requester_id: me }, { recipient_id: me }] };
    const status = data?.status;
    const query =
      status && status !== "all" ? { $and: [base, { request_status: status }] } : base;

    const items = rows(
      await svc.entities.EmergencyRequest.filter(query, { limit: 100, sort: "-created_date" }),
    );

    const counts = { all: 0 };
    for (const s of ["pending", "verified", "rejected", "expired", "cancelled"]) {
      counts[s] = await countOf(svc.entities.EmergencyRequest, {
        $and: [base, { request_status: s }],
      });
      counts.all += counts[s];
    }
    return { items, counts, meId: me };
  });

export const createEmergencyRequest = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      groupId: z.string().min(1, "Choose a family circle"),
      recipientId: z.string().min(1, "Choose a family member"),
      emergencyCategory: z.enum(categories),
      description: z.string().trim().min(10, "Describe the emergency").max(800),
      optionalAmount: z.number().min(0).max(100000000).optional(),
      priority: z.enum(["low", "normal", "high", "critical"]),
    }),
  )
  .handler(async ({ data, context }) => {
    const svc = svcOf(context);
    const me = context.user.id;
    if (data.recipientId === me) throw new Error("Choose a family member to confirm this request.");

    await requireMember(svc, data.groupId, me);
    const recipient = await activeMembership(svc, data.groupId, data.recipientId);
    if (!recipient) throw new Error("That person is not an active member of this circle.");

    const duplicate = rows(
      await svc.entities.EmergencyRequest.filter(
        {
          requester_id: me,
          recipient_id: data.recipientId,
          group_id: data.groupId,
          request_status: "pending",
        },
        { limit: 1 },
      ),
    )[0];
    if (duplicate) throw new Error("You already have a pending emergency request with this person.");

    const group = await svc.entities.FamilyGroup.get(data.groupId);
    const record = await svc.entities.EmergencyRequest.create({
      request_reference: reference("EM"),
      requester_id: me,
      requester_name: displayName(context.user),
      recipient_id: data.recipientId,
      recipient_name: recipient.user_full_name || "Member",
      group_id: group.id,
      group_name: group.group_name,
      description: data.description,
      emergency_category: data.emergencyCategory,
      optional_amount: data.optionalAmount ?? null,
      priority: data.priority,
      request_status: "pending",
      expiration_date: daysFromNow(2),
      is_demo: false,
    });

    await notify(svc, {
      recipientId: data.recipientId,
      type: "emergency_request",
      title: "Emergency request needs confirmation",
      message: `${displayName(context.user)} asked you to confirm an emergency request in "${group.group_name}".`,
      recordId: record.id,
      page: "/emergency",
    });
    await writeAudit(svc, {
      actorId: me,
      actorName: displayName(context.user),
      groupId: group.id,
      groupName: group.group_name,
      actionType: "emergency_created",
      recordId: record.id,
      description: `Created an emergency request (${data.emergencyCategory}) for ${recipient.user_full_name || "a member"}`,
    });
    await sendConfirmationEmail(svc, {
      recipientId: me,
      subject: `Emergency request ${record.request_reference} sent`,
      heading: "Your emergency request was sent",
      intro: `${recipient.user_full_name || "Your family member"} has been asked to confirm this request in "${group.group_name}".`,
      reference: record.request_reference,
      lines: [
        { label: "Category", value: data.emergencyCategory.replace(/_/g, " ") },
        { label: "Priority", value: data.priority },
        ...(data.optionalAmount ? [{ label: "Amount", value: data.optionalAmount }] : []),
        { label: "Sent to", value: recipient.user_full_name || "Member" },
        { label: "Circle", value: group.group_name },
        { label: "Expires", value: new Date(record.expiration_date).toUTCString() },
      ],
      page: "/emergency",
    });

    return { id: record.id, reference: record.request_reference };
  });

export const respondEmergencyRequest = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().min(1), decision: z.enum(["verified", "rejected"]) }))
  .handler(async ({ data, context }) => {
    const svc = svcOf(context);
    const record = await svc.entities.EmergencyRequest.get(data.id);

    if (record.recipient_id !== context.user.id) {
      throw new Error("Only the person this request was sent to can answer it.");
    }
    if (record.request_status !== "pending") throw new Error("This request has already been answered.");
    if (record.expiration_date && record.expiration_date < nowIso()) {
      await svc.entities.EmergencyRequest.update(record.id, { request_status: "expired" });
      throw new Error("This request has expired and can no longer be answered.");
    }

    await svc.entities.EmergencyRequest.updateMany(
      { id: record.id, request_status: "pending" },
      {
        $set: {
          request_status: data.decision,
          response_date: nowIso(),
          responded_by: context.user.id,
        },
      },
    );

    const after = await svc.entities.EmergencyRequest.get(record.id);
    if (after.request_status !== data.decision) {
      throw new Error("This request was already answered. Nothing was changed.");
    }

    const me = displayName(context.user);
    await notify(svc, {
      recipientId: record.requester_id,
      type: "emergency_response",
      title: data.decision === "verified" ? "Emergency request confirmed" : "Emergency request rejected",
      message: `${me} ${data.decision === "verified" ? "confirmed" : "rejected"} your emergency request.`,
      recordId: record.id,
      page: "/emergency",
    });
    await writeAudit(svc, {
      actorId: context.user.id,
      actorName: me,
      groupId: record.group_id,
      groupName: record.group_name,
      actionType: data.decision === "verified" ? "emergency_verified" : "emergency_rejected",
      recordId: record.id,
      description: `${me} responded "${data.decision}" to an emergency request from ${record.requester_name || "a member"}`,
      isDemo: !!record.is_demo,
    });

    return { status: data.decision };
  });

export const cancelEmergencyRequest = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    const svc = svcOf(context);
    const record = await svc.entities.EmergencyRequest.get(data.id);
    if (record.requester_id !== context.user.id) {
      throw new Error("Only the person who created this request can cancel it.");
    }
    if (record.request_status !== "pending") throw new Error("Only a pending request can be cancelled.");

    await svc.entities.EmergencyRequest.update(record.id, {
      request_status: "cancelled",
      response_date: nowIso(),
    });
    await notify(svc, {
      recipientId: record.recipient_id,
      type: "emergency_response",
      title: "Emergency request cancelled",
      message: `${displayName(context.user)} cancelled their emergency request.`,
      recordId: record.id,
      page: "/emergency",
    });
    await writeAudit(svc, {
      actorId: context.user.id,
      actorName: displayName(context.user),
      groupId: record.group_id,
      groupName: record.group_name,
      actionType: "emergency_cancelled",
      recordId: record.id,
      description: `Cancelled an emergency request to ${record.recipient_name || "a member"}`,
      isDemo: !!record.is_demo,
    });
    return { ok: true };
  });