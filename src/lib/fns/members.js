import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import {
  displayName,
  notify,
  nowIso,
  reference,
  requireMember,
  rows,
  svcOf,
  writeAudit,
} from "@/lib/trust.server";

export const RELATIONSHIPS = [
  "father",
  "mother",
  "brother",
  "sister",
  "husband",
  "wife",
  "son",
  "daughter",
  "grandfather",
  "grandmother",
  "other",
];

export const GENDERS = ["male", "female", "other", "prefer_not_to_say"];

const digits = (value) => String(value || "").replace(/[^\d]/g, "");

const memberShape = {
  full_name: z.string().trim().min(2, "Enter the member's full name").max(80),
  profile_photo: z.string().max(600).optional(),
  date_of_birth: z.string().max(30).optional(),
  gender: z.string().max(30).optional(),
  relationship: z.enum(RELATIONSHIPS),
  country_code: z
    .string()
    .trim()
    .regex(/^\+\d{1,4}$/, "Use a country code like +91"),
  phone_number: z
    .string()
    .trim()
    .refine((v) => digits(v).length >= 6 && digits(v).length <= 15, "Enter a valid phone number"),
  email: z
    .string()
    .trim()
    .regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, "Enter a valid email address"),
  address: z.string().trim().max(300).optional(),
  emergency_contact: z.string().trim().max(120).optional(),
  personal_note: z.string().trim().max(500).optional(),
};

const normalise = (data) => ({
  full_name: data.full_name,
  profile_photo: data.profile_photo || "",
  date_of_birth: data.date_of_birth || "",
  gender: GENDERS.includes(data.gender) ? data.gender : "prefer_not_to_say",
  relationship: data.relationship,
  country_code: data.country_code,
  phone_number: digits(data.phone_number),
  email: data.email.toLowerCase(),
  address: data.address || "",
  emergency_contact: data.emergency_contact || "",
  personal_note: data.personal_note || "",
});

async function loadMember(svc, memberId) {
  try {
    return await svc.entities.FamilyMember.get(memberId);
  } catch {
    throw new Error("That family member could not be found.");
  }
}

async function requireManage(svc, member, user) {
  const membership = await requireMember(svc, member.group_id, user.id);
  const isAdmin = ["owner", "admin"].includes(membership.role);
  if (!isAdmin && member.owner_user_id !== user.id) {
    throw new Error("Only the person who added this member, or a circle administrator, can change it.");
  }
  return membership;
}

async function duplicate(svc, groupId, { email, phone_number }, ignoreId) {
  const existing = rows(
    await svc.entities.FamilyMember.filter({ group_id: groupId }, { limit: 300 }),
  ).filter((m) => m.id !== ignoreId);
  if (existing.some((m) => (m.email || "").toLowerCase() === email)) {
    throw new Error("A family member with this email address is already in this circle.");
  }
  if (existing.some((m) => digits(m.phone_number) === phone_number)) {
    throw new Error("A family member with this phone number is already in this circle.");
  }
}

// The member's linked account decides whether a verification request can reach them.
async function linkedUserId(svc, groupId, email) {
  const members = rows(
    await svc.entities.GroupMembership.filter(
      { group_id: groupId, membership_status: "active" },
      { limit: 300 },
    ),
  );
  const match = members.find((m) => (m.user_email || "").toLowerCase() === email);
  return match?.user_id || "";
}

export const addFamilyMember = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ group_id: z.string().min(1) }).extend(memberShape))
  .handler(async ({ data, context }) => {
    const svc = svcOf(context);
    await requireMember(svc, data.group_id, context.user.id);

    // Light abuse guard: a single account cannot flood a circle.
    const since = new Date(Date.now() - 60_000).toISOString();
    const recent = rows(
      await svc.entities.FamilyMember.filter(
        { owner_user_id: context.user.id, created_date: { $gte: since } },
        { limit: 10 },
      ),
    );
    if (recent.length >= 5) {
      throw new Error("You are adding members too quickly. Please wait a minute and try again.");
    }

    const clean = normalise(data);
    await duplicate(svc, data.group_id, clean, null);

    const group = await svc.entities.FamilyGroup.get(data.group_id);
    const record = await svc.entities.FamilyMember.create({
      member_id: reference("FM"),
      owner_user_id: context.user.id,
      group_id: group.id,
      user_id: await linkedUserId(svc, group.id, clean.email),
      ...clean,
      created_at: nowIso(),
      updated_at: nowIso(),
    });

    await writeAudit(svc, {
      actorId: context.user.id,
      actorName: displayName(context.user),
      groupId: group.id,
      groupName: group.group_name,
      actionType: "member_added",
      recordId: record.id,
      description: `Added ${record.full_name} (${record.relationship}) to "${group.group_name}"`,
    });

    return { id: record.id, full_name: record.full_name };
  });

export const updateFamilyMember = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ memberId: z.string().min(1) }).extend(memberShape))
  .handler(async ({ data, context }) => {
    const svc = svcOf(context);
    const member = await loadMember(svc, data.memberId);
    await requireManage(svc, member, context.user);

    const clean = normalise(data);
    await duplicate(svc, member.group_id, clean, member.id);

    const updated = await svc.entities.FamilyMember.update(member.id, {
      ...clean,
      user_id: await linkedUserId(svc, member.group_id, clean.email),
      updated_at: nowIso(),
    });

    await writeAudit(svc, {
      actorId: context.user.id,
      actorName: displayName(context.user),
      groupId: member.group_id,
      actionType: "member_updated",
      recordId: member.id,
      description: `Updated the details of ${updated.full_name}`,
    });

    return { id: updated.id };
  });

export const removeFamilyMember = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ memberId: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    const svc = svcOf(context);
    const member = await loadMember(svc, data.memberId);
    await requireManage(svc, member, context.user);

    await svc.entities.FamilyMember.delete(member.id);

    await writeAudit(svc, {
      actorId: context.user.id,
      actorName: displayName(context.user),
      groupId: member.group_id,
      actionType: "member_removed",
      recordId: member.id,
      description: `Removed ${member.full_name} from the circle`,
    });

    if (member.user_id && member.user_id !== context.user.id) {
      await notify(svc, {
        recipientId: member.user_id,
        type: "security_alert",
        title: "Removed from a circle",
        message: `${displayName(context.user)} removed your details from a family circle.`,
        recordId: member.group_id,
        page: "/circles",
      });
    }

    return { ok: true };
  });

// Latest verification outcome per linked account, so a card can show a real status.
function statusByUser(requests) {
  const map = new Map();
  for (const request of requests) {
    const current = map.get(request.recipient_id);
    if (current) continue;
    const status = request.verification_status;
    map.set(
      request.recipient_id,
      status === "rejected" ? "failed" : status === "verified" ? "verified" : status === "pending" ? "pending" : "unverified",
    );
  }
  return map;
}

export const getFamilyMembers = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ groupId: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    const svc = svcOf(context);
    const membership = await requireMember(svc, data.groupId, context.user.id);
    const group = await svc.entities.FamilyGroup.get(data.groupId);

    const members = rows(
      await svc.entities.FamilyMember.filter(
        { group_id: data.groupId },
        { limit: 300, sort: "full_name" },
      ),
    );
    const requests = rows(
      await svc.entities.VerificationRequest.filter(
        { group_id: data.groupId },
        { limit: 300, sort: "-created_date" },
      ),
    );
    const statuses = statusByUser(requests);
    const isAdmin = ["owner", "admin"].includes(membership.role);

    return {
      group: { id: group.id, group_name: group.group_name },
      canAdd: true,
      my_role: membership.role,
      members: members.map((member) => ({
        id: member.id,
        member_id: member.member_id || "",
        full_name: member.full_name || "Member",
        profile_photo: member.profile_photo || "",
        relationship: member.relationship || "other",
        country_code: member.country_code || "",
        phone_number: member.phone_number || "",
        email: member.email || "",
        user_id: member.user_id || "",
        is_mine: member.owner_user_id === context.user.id,
        can_manage: isAdmin || member.owner_user_id === context.user.id,
        verification_status: (member.user_id && statuses.get(member.user_id)) || "unverified",
      })),
    };
  });

export const getFamilyMemberDetails = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ memberId: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    const svc = svcOf(context);
    const member = await loadMember(svc, data.memberId);
    const membership = await requireMember(svc, member.group_id, context.user.id);
    const isAdmin = ["owner", "admin"].includes(membership.role);

    let verifications = [];
    let activity = [];
    if (member.user_id) {
      verifications = rows(
        await svc.entities.VerificationRequest.filter(
          {
            group_id: member.group_id,
            $or: [{ recipient_id: member.user_id }, { requester_id: member.user_id }],
          },
          { limit: 20, sort: "-created_date" },
        ),
      );
      activity = rows(
        await svc.entities.AuditLog.filter(
          { actor_id: member.user_id },
          { limit: 10, sort: "-created_date" },
        ),
      );
    }

    return {
      member: {
        ...member,
        member_id: member.member_id || "",
        full_name: member.full_name || "Member",
        relationship: member.relationship || "other",
        gender: member.gender || "prefer_not_to_say",
      },
      can_manage: isAdmin || member.owner_user_id === context.user.id,
      linked: Boolean(member.user_id),
      verifications: verifications.map((v) => ({
        id: v.id,
        reference: v.request_reference || "",
        status: v.verification_status,
        reason: v.reason || "",
        created_date: v.created_date,
        response_date: v.response_date || "",
        requester_name: v.requester_name || "",
        recipient_name: v.recipient_name || "",
        outgoing: v.requester_id === member.user_id,
      })),
      activity: activity.map((a) => ({
        id: a.id,
        action_type: a.action_type,
        description: a.event_description,
        created_date: a.created_date,
      })),
    };
  });