import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import {
  activeMembership,
  countOf,
  daysFromNow,
  displayName,
  expireStale,
  hashChallenge,
  myGroupIds,
  newChallenge,
  notify,
  nowIso,
  reference,
  requireMember,
  rows,
  sendConfirmationEmail,
  svcOf,
  writeAudit,
} from "@/lib/trust.server";

export const listVerifications = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ status: z.string().optional() }).optional())
  .handler(async ({ data, context }) => {
    const svc = svcOf(context);
    const me = context.user.id;
    const groupIds = await myGroupIds(svc, me);
    await expireStale(svc, "VerificationRequest", "verification_status", groupIds, "/verify");

    const base = { $or: [{ requester_id: me }, { recipient_id: me }] };
    const status = data?.status;
    const query =
      status && status !== "all"
        ? { $and: [base, { verification_status: status }] }
        : base;

    const items = rows(
      await svc.entities.VerificationRequest.filter(query, { limit: 100, sort: "-created_date" }),
    );

    const counts = { all: 0 };
    for (const s of ["pending", "verified", "rejected", "expired", "cancelled"]) {
      counts[s] = await countOf(svc.entities.VerificationRequest, {
        $and: [base, { verification_status: s }],
      });
      counts.all += counts[s];
    }

    return { items, counts, meId: me };
  });

export const createVerification = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      groupId: z.string().min(1, "Choose a family circle"),
      recipientId: z.string().min(1, "Choose a family member"),
      reason: z.string().trim().min(5, "Explain what you need confirmed").max(400),
    }),
  )
  .handler(async ({ data, context }) => {
    const svc = svcOf(context);
    const me = context.user.id;

    if (data.recipientId === me) {
      throw new Error("You cannot send a verification request to yourself.");
    }
    await requireMember(svc, data.groupId, me);
    const recipient = await activeMembership(svc, data.groupId, data.recipientId);
    if (!recipient) throw new Error("That person is not an active member of this circle.");

    const duplicate = rows(
      await svc.entities.VerificationRequest.filter(
        {
          requester_id: me,
          recipient_id: data.recipientId,
          group_id: data.groupId,
          verification_status: "pending",
        },
        { limit: 1 },
      ),
    )[0];
    if (duplicate) {
      throw new Error(
        "You already have a pending verification request with this person. Wait for their answer.",
      );
    }

    const group = await svc.entities.FamilyGroup.get(data.groupId);
    const challenge = newChallenge();
    const record = await svc.entities.VerificationRequest.create({
      request_reference: reference("VR"),
      requester_id: me,
      requester_name: displayName(context.user),
      recipient_id: data.recipientId,
      recipient_name: recipient.user_full_name || "Member",
      group_id: group.id,
      group_name: group.group_name,
      reason: data.reason,
      challenge_hash: await hashChallenge(challenge),
      challenge_consumed: false,
      expiration_date: daysFromNow(1),
      verification_status: "pending",
      is_demo: false,
    });

    await notify(svc, {
      recipientId: data.recipientId,
      type: "verification_request",
      title: "Identity verification requested",
      message: `${displayName(context.user)} asked you to confirm an identity request in "${group.group_name}".`,
      recordId: record.id,
      page: "/verify",
    });
    await writeAudit(svc, {
      actorId: me,
      actorName: displayName(context.user),
      groupId: group.id,
      groupName: group.group_name,
      actionType: "verification_created",
      recordId: record.id,
      description: `Requested identity verification from ${recipient.user_full_name || "a member"}`,
    });
    await sendConfirmationEmail(svc, {
      recipientId: me,
      subject: `Verification request ${record.request_reference} sent`,
      heading: "Your verification request was sent",
      intro: `${recipient.user_full_name || "Your family member"} has been asked to confirm this request in "${group.group_name}".`,
      reference: record.request_reference,
      lines: [
        { label: "Sent to", value: recipient.user_full_name || "Member" },
        { label: "Circle", value: group.group_name },
        { label: "Expires", value: new Date(record.expiration_date).toUTCString() },
      ],
      page: "/verify",
    });

    return {
      id: record.id,
      reference: record.request_reference,
      expires: record.expiration_date,
    };
  });

export const respondVerification = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().min(1), decision: z.enum(["verified", "rejected"]) }))
  .handler(async ({ data, context }) => {
    const svc = svcOf(context);
    const record = await svc.entities.VerificationRequest.get(data.id);

    if (record.recipient_id !== context.user.id) {
      throw new Error("Only the person this request was sent to can answer it.");
    }
    if (record.verification_status !== "pending") {
      throw new Error("This request has already been answered.");
    }
    if (record.challenge_consumed || !record.challenge_hash) {
      throw new Error("This challenge has already been used.");
    }
    if (record.expiration_date && record.expiration_date < nowIso()) {
      await svc.entities.VerificationRequest.update(record.id, {
        verification_status: "expired",
      });
      throw new Error("This request has expired and can no longer be answered.");
    }

    // Atomic single-use consumption: only a still-pending, unused challenge can change.
    await svc.entities.VerificationRequest.updateMany(
      { id: record.id, verification_status: "pending", challenge_consumed: false },
      {
        $set: {
          verification_status: data.decision,
          response_date: nowIso(),
          responded_by: context.user.id,
          challenge_consumed: true,
          challenge_hash: "",
        },
      },
    );

    const after = await svc.entities.VerificationRequest.get(record.id);
    if (after.verification_status !== data.decision || after.responded_by !== context.user.id) {
      throw new Error("This request was already answered. Nothing was changed.");
    }

    const me = displayName(context.user);
    await notify(svc, {
      recipientId: record.requester_id,
      type: "verification_response",
      title: data.decision === "verified" ? "Identity confirmed" : "Identity not confirmed",
      message: `${me} ${data.decision === "verified" ? "confirmed" : "rejected"} your verification request.`,
      recordId: record.id,
      page: "/history",
    });
    await writeAudit(svc, {
      actorId: context.user.id,
      actorName: me,
      groupId: record.group_id,
      groupName: record.group_name,
      actionType: data.decision === "verified" ? "verification_verified" : "verification_rejected",
      recordId: record.id,
      description: `${me} responded "${data.decision}" to a verification request from ${record.requester_name || "a member"}`,
      isDemo: !!record.is_demo,
    });

    return { status: data.decision };
  });

export const cancelVerification = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    const svc = svcOf(context);
    const record = await svc.entities.VerificationRequest.get(data.id);
    if (record.requester_id !== context.user.id) {
      throw new Error("Only the person who created this request can cancel it.");
    }
    if (record.verification_status !== "pending") {
      throw new Error("Only a pending request can be cancelled.");
    }
    await svc.entities.VerificationRequest.update(record.id, {
      verification_status: "cancelled",
      challenge_hash: "",
      challenge_consumed: true,
      response_date: nowIso(),
    });
    await notify(svc, {
      recipientId: record.recipient_id,
      type: "verification_response",
      title: "Verification request cancelled",
      message: `${displayName(context.user)} cancelled their verification request.`,
      recordId: record.id,
      page: "/verify",
    });
    await writeAudit(svc, {
      actorId: context.user.id,
      actorName: displayName(context.user),
      groupId: record.group_id,
      groupName: record.group_name,
      actionType: "verification_cancelled",
      recordId: record.id,
      description: `Cancelled a verification request to ${record.recipient_name || "a member"}`,
      isDemo: !!record.is_demo,
    });
    return { ok: true };
  });