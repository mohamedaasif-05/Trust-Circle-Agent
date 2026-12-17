import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import {
  countOf,
  ensureProfile,
  expireStale,
  myMemberships,
  rows,
  svcOf,
} from "@/lib/trust.server";

export const getDashboard = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const svc = svcOf(context);
    const me = context.user.id;
    const profile = await ensureProfile(svc, context.user);
    const memberships = await myMemberships(svc, me);
    const groupIds = memberships.map((m) => m.group_id);

    await expireStale(svc, "VerificationRequest", "verification_status", groupIds, "/verify");
    await expireStale(svc, "EmergencyRequest", "request_status", groupIds, "/emergency");

    const activeMembers = groupIds.length
      ? rows(
          await svc.entities.GroupMembership.filter(
            { group_id: { $in: groupIds }, membership_status: "active" },
            { limit: 500 },
          ),
        )
      : [];
    const trustedMemberIds = new Set(activeMembers.map((m) => m.user_id));
    trustedMemberIds.delete(me);

    const vBase = { $or: [{ requester_id: me }, { recipient_id: me }] };
    const vStatus = {};
    for (const s of ["pending", "verified", "rejected", "expired", "cancelled"]) {
      vStatus[s] = await countOf(svc.entities.VerificationRequest, {
        $and: [vBase, { verification_status: s }],
      });
    }

    const pendingIncoming = await countOf(svc.entities.VerificationRequest, {
      recipient_id: me,
      verification_status: "pending",
    });
    const emergencyPending = await countOf(svc.entities.EmergencyRequest, {
      $or: [{ requester_id: me }, { recipient_id: me }],
      request_status: "pending",
    });
    const reportCount = await countOf(svc.entities.ScamReport, { reporter_id: me });

    const [incomingVerifications, incomingEmergencies, recentReports, invitations] =
      await Promise.all([
        svc.entities.VerificationRequest.filter(
          { recipient_id: me, verification_status: "pending" },
          { limit: 3, sort: "-created_date" },
        ),
        svc.entities.EmergencyRequest.filter(
          { recipient_id: me, request_status: "pending" },
          { limit: 3, sort: "-created_date" },
        ),
        svc.entities.ScamReport.filter({ reporter_id: me }, { limit: 3, sort: "-created_date" }),
        svc.entities.FamilyInvitation.filter(
          { invitee_email: (context.user.email || "").toLowerCase(), invitation_status: "pending" },
          { limit: 3 },
        ),
      ]);

    const since = new Date(Date.now() - 6 * 86400000).toISOString();
    const recentVerifications = rows(
      await svc.entities.VerificationRequest.filter(
        { $and: [vBase, { created_date: { $gte: since } }] },
        { limit: 200 },
      ),
    );

    const chart = [];
    for (let i = 6; i >= 0; i -= 1) {
      const day = new Date(Date.now() - i * 86400000);
      const key = day.toISOString().slice(0, 10);
      const sameDay = recentVerifications.filter((r) => (r.created_date || "").slice(0, 10) === key);
      chart.push({
        date: key,
        label: day.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
        verified: sameDay.filter((r) => r.verification_status === "verified").length,
        rejected: sameDay.filter((r) => r.verification_status === "rejected").length,
        pending: sameDay.filter((r) => r.verification_status === "pending").length,
      });
    }

    const timeline = rows(
      await svc.entities.AuditLog.filter({ actor_id: me }, { limit: 8, sort: "-created_date" }),
    );

    const checklist = [
      {
        key: "circle",
        label: "Create a family circle",
        done: groupIds.length > 0,
        hint: "A circle is where invitations and verification requests live.",
        page: "/circles",
      },
      {
        key: "members",
        label: "Invite at least two family members",
        done: trustedMemberIds.size >= 2,
        hint: "Verification only works when the people you trust are in the circle.",
        page: "/circles",
      },
      {
        key: "profile",
        label: "Add your full name",
        done: !!profile.full_name && profile.full_name !== context.user.email,
        hint: "Family members need to recognise you in requests.",
        page: "/profile",
      },
      {
        key: "verification",
        label: "Complete a verification",
        done: vStatus.verified > 0,
        hint: "Try one with a family member before you need it in a hurry.",
        page: "/verify",
      },
      {
        key: "notifications",
        label: "Keep in-app notifications on",
        done: !!profile.notify_in_app,
        hint: "Requests expire — notifications are how you hear about them in time.",
        page: "/profile",
      },
      {
        key: "audit",
        label: "Review your audit trail",
        done: timeline.length > 0,
        hint: "Every membership change and request is recorded there.",
        page: "/audit",
      },
    ];

    const recommendations = [];
    if (pendingIncoming > 0) {
      recommendations.push({
        title: `${pendingIncoming} request${pendingIncoming === 1 ? "" : "s"} waiting for your answer`,
        body: "Only you can confirm or reject a request sent to you. Do it before it expires.",
        page: "/verify",
        cta: "Review requests",
        tone: "warn",
      });
    }
    if (!groupIds.length) {
      recommendations.push({
        title: "Start with a family circle",
        body: "Create a circle and invite the people you would call in an emergency.",
        page: "/circles",
        cta: "Create a circle",
        tone: "info",
      });
    } else if (trustedMemberIds.size < 2) {
      recommendations.push({
        title: "Your circle is small",
        body: "Invite at least two family members so a request always has someone to answer it.",
        page: "/circles",
        cta: "Invite members",
        tone: "info",
      });
    }
    recommendations.push({
      title: "Never transfer money on an unverified message",
      body: "A verified request means the account confirmed it — it is not a guarantee the request is legitimate.",
      page: "/emergency",
      cta: "Open emergency protocol",
      tone: "danger",
    });
    if (reportCount === 0) {
      recommendations.push({
        title: "Report the first suspicious message you see",
        body: "A reference number and a record help the whole circle recognise the pattern.",
        page: "/reports",
        cta: "File a report",
        tone: "info",
      });
    }

    return {
      profile,
      user: { id: me, email: context.user.email, role: context.user.role },
      stats: {
        groups: groupIds.length,
        members: trustedMemberIds.size,
        pendingIncoming,
        verified: vStatus.verified,
        rejected: vStatus.rejected,
        expired: vStatus.expired,
        cancelled: vStatus.cancelled,
        emergency: emergencyPending,
        reports: reportCount,
      },
      chart,
      timeline,
      checklist,
      recommendations,
      pendingVerifications: rows(incomingVerifications),
      pendingEmergencies: rows(incomingEmergencies),
      recentReports: rows(recentReports),
      invitations: rows(invitations),
    };
  });

export const listAudit = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ groupId: z.string().optional() }))
  .handler(async ({ data, context }) => {
    const svc = svcOf(context);
    const me = context.user.id;
    const memberships = await myMemberships(svc, me);
    const adminIds = memberships
      .filter((m) => ["owner", "admin"].includes(m.role))
      .map((m) => m.group_id);

    const visible = adminIds.length
      ? { $or: [{ actor_id: me }, { group_id: { $in: adminIds } }] }
      : { actor_id: me };

    const query =
      data.groupId && data.groupId !== "all"
        ? { $and: [visible, { group_id: data.groupId }] }
        : visible;

    const items = rows(await svc.entities.AuditLog.filter(query, { limit: 150, sort: "-created_date" }));
    return {
      items,
      groups: memberships.map((m) => ({ id: m.group_id, name: m.group_name || "Family circle", role: m.role })),
    };
  });