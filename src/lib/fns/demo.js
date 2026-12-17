import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/lib/auth-middleware";
import {
  daysFromNow,
  displayName,
  hashChallenge,
  newChallenge,
  nowIso,
  reference,
  rows,
  svcOf,
} from "@/lib/trust.server";

const DEMO_PREFIX = "demo-";

export const demoState = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const svc = svcOf(context);
    const groups = rows(
      await svc.entities.FamilyGroup.filter(
        { owner_id: context.user.id, is_demo: true },
        { limit: 10 },
      ),
    );
    return {
      active: groups.length > 0,
      groupId: groups[0]?.id ?? null,
      groupName: groups[0]?.group_name ?? null,
    };
  });

export const seedDemo = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const svc = svcOf(context);
    const me = context.user;
    const myName = displayName(me);

    const existing = rows(
      await svc.entities.FamilyGroup.filter({ owner_id: me.id, is_demo: true }, { limit: 1 }),
    )[0];
    if (existing) return { created: false, groupId: existing.id };

    const group = await svc.entities.FamilyGroup.create({
      group_name: "Sharma Family (DEMO DATA)",
      description:
        "Sample circle created for demonstration. Nothing in this circle is a real family record.",
      owner_id: me.id,
      owner_name: myName,
      is_demo: true,
    });

    const demoMembers = [
      { user_id: `${DEMO_PREFIX}${group.id}-meera`, name: "Meera Sharma (demo)", role: "admin" },
      { user_id: `${DEMO_PREFIX}${group.id}-rohan`, name: "Rohan Sharma (demo)", role: "member" },
      { user_id: `${DEMO_PREFIX}${group.id}-ila`, name: "Ila Sharma (demo)", role: "member" },
    ];

    await svc.entities.GroupMembership.create({
      group_id: group.id,
      group_name: group.group_name,
      user_id: me.id,
      user_full_name: myName,
      user_email: me.email,
      role: "owner",
      membership_status: "active",
      joined_date: nowIso(),
      is_demo: true,
    });

    for (const member of demoMembers) {
      await svc.entities.GroupMembership.create({
        group_id: group.id,
        group_name: group.group_name,
        user_id: member.user_id,
        user_full_name: member.name,
        user_email: `${member.user_id}@demo.invalid`,
        role: member.role,
        membership_status: "active",
        joined_date: daysFromNow(-30),
        is_demo: true,
      });
    }

    const pending = await svc.entities.VerificationRequest.create({
      request_reference: reference("VR"),
      requester_id: demoMembers[0].user_id,
      requester_name: demoMembers[0].name,
      recipient_id: me.id,
      recipient_name: myName,
      group_id: group.id,
      group_name: group.group_name,
      reason:
        "Someone messaged me from your account asking for money. Please confirm it was really you.",
      challenge_hash: await hashChallenge(newChallenge()),
      challenge_consumed: false,
      expiration_date: daysFromNow(1),
      verification_status: "pending",
      is_demo: true,
    });

    await svc.entities.VerificationRequest.create({
      request_reference: reference("VR"),
      requester_id: me.id,
      requester_name: myName,
      recipient_id: demoMembers[1].user_id,
      recipient_name: demoMembers[1].name,
      group_id: group.id,
      group_name: group.group_name,
      reason: "Checking that the new bank details message really came from you.",
      challenge_hash: "",
      challenge_consumed: true,
      expiration_date: daysFromNow(-1),
      verification_status: "verified",
      response_date: daysFromNow(-2),
      responded_by: demoMembers[1].user_id,
      is_demo: true,
    });

    const emergency = await svc.entities.EmergencyRequest.create({
      request_reference: reference("EM"),
      requester_id: demoMembers[2].user_id,
      requester_name: demoMembers[2].name,
      recipient_id: me.id,
      recipient_name: myName,
      group_id: group.id,
      group_name: group.group_name,
      description:
        "I am stranded at the station and need money sent tonight. My phone battery is nearly dead, please do not call.",
      emergency_category: "money_request",
      optional_amount: 45000,
      priority: "critical",
      request_status: "pending",
      expiration_date: daysFromNow(2),
      is_demo: true,
    });

    await svc.entities.ScamReport.create({
      report_reference: reference("SR"),
      reporter_id: me.id,
      reporter_name: myName,
      group_id: group.id,
      group_name: group.group_name,
      scam_category: "impersonation",
      description:
        "A profile copied my cousin's name and photo and asked three relatives for a transfer within ten minutes.",
      incident_date: daysFromNow(-3).slice(0, 10),
      related_member_name: demoMembers[2].name,
      evidence_file: "",
      evidence_file_name: "",
      report_status: "under_review",
      reviewer_id: demoMembers[0].user_id,
      reviewer_note: "Demo record — a real circle administrator would review this.",
      is_demo: true,
    });

    await svc.entities.Notification.create({
      recipient_id: me.id,
      notification_type: "verification_request",
      title: "Identity verification requested",
      message: `${demoMembers[0].name} asked you to confirm an identity request in "${group.group_name}".`,
      related_record_id: pending.id,
      related_page: "/verify",
      is_read: false,
      is_demo: true,
    });
    await svc.entities.Notification.create({
      recipient_id: me.id,
      notification_type: "emergency_request",
      title: "Emergency request needs confirmation",
      message: `${demoMembers[2].name} asked you to confirm an emergency request in "${group.group_name}".`,
      related_record_id: emergency.id,
      related_page: "/emergency",
      is_read: false,
      is_demo: true,
    });

    for (const entry of [
      ["group_created", `Created the demo circle "${group.group_name}"`],
      ["invitation_accepted", `${demoMembers[0].name} joined the demo circle`],
      ["verification_created", `${demoMembers[0].name} requested identity verification`],
    ]) {
      await svc.entities.AuditLog.create({
        actor_id: me.id,
        actor_name: myName,
        group_id: group.id,
        group_name: group.group_name,
        action_type: entry[0],
        related_record_id: group.id,
        event_description: entry[1],
        is_demo: true,
      });
    }

    return { created: true, groupId: group.id };
  });

export const clearDemo = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const svc = svcOf(context);
    const me = context.user.id;
    const groups = rows(
      await svc.entities.FamilyGroup.filter({ owner_id: me, is_demo: true }, { limit: 20 }),
    );
    const ids = groups.map((g) => g.id);

    if (ids.length) {
      const scope = { group_id: { $in: ids } };
      await svc.entities.GroupMembership.deleteMany(scope);
      await svc.entities.FamilyInvitation.deleteMany(scope);
      await svc.entities.VerificationRequest.deleteMany(scope);
      await svc.entities.EmergencyRequest.deleteMany(scope);
      await svc.entities.ScamReport.deleteMany(scope);
      await svc.entities.AuditLog.deleteMany(scope);
      await svc.entities.FamilyGroup.deleteMany({ id: { $in: ids } });
    }
    await svc.entities.Notification.deleteMany({ recipient_id: me, is_demo: true });

    return { cleared: ids.length };
  });