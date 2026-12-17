import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import {
  daysFromNow,
  displayName,
  activeMembership,
  myMemberships,
  nowIso,
  notify,
  requireGroupAdmin,
  requireMember,
  rows,
  svcOf,
  writeAudit,
} from "@/lib/trust.server";

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, "Enter a valid email address");

export const listGroups = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const svc = svcOf(context);
    const memberships = await myMemberships(svc, context.user.id);
    if (!memberships.length) return { groups: [] };

    const ids = memberships.map((m) => m.group_id);
    const groups = rows(await svc.entities.FamilyGroup.filter({ id: { $in: ids } }, { limit: 100 }));
    const allMembers = rows(
      await svc.entities.GroupMembership.filter(
        { group_id: { $in: ids }, membership_status: "active" },
        { limit: 500 },
      ),
    );

    return {
      groups: groups.map((group) => {
        const mine = memberships.find((m) => m.group_id === group.id);
        const members = allMembers.filter((m) => m.group_id === group.id);
        return {
          id: group.id,
          group_name: group.group_name,
          description: group.description || "",
          owner_id: group.owner_id,
          owner_name: group.owner_name || "",
          is_demo: !!group.is_demo,
          created_date: group.created_date,
          my_role: mine?.role ?? "member",
          member_count: members.length,
          members: members.slice(0, 5).map((m) => ({
            user_id: m.user_id,
            user_full_name: m.user_full_name || "Member",
          })),
        };
      }),
    };
  });

export const getGroup = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ groupId: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    const svc = svcOf(context);
    const mine = await requireMember(svc, data.groupId, context.user.id);
    const group = await svc.entities.FamilyGroup.get(data.groupId);
    const members = rows(
      await svc.entities.GroupMembership.filter(
        { group_id: data.groupId, membership_status: "active" },
        { limit: 200 },
      ),
    ).sort((a, b) => {
      const rank = { owner: 0, admin: 1, member: 2 };
      return (rank[a.role] ?? 3) - (rank[b.role] ?? 3);
    });

    const isAdmin = ["owner", "admin"].includes(mine.role);
    const invitations = isAdmin
      ? rows(
          await svc.entities.FamilyInvitation.filter(
            { group_id: data.groupId, invitation_status: "pending" },
            { limit: 100, sort: "-created_date" },
          ),
        )
      : [];

    return {
      group: {
        id: group.id,
        group_name: group.group_name,
        description: group.description || "",
        owner_id: group.owner_id,
        is_demo: !!group.is_demo,
        created_date: group.created_date,
      },
      members: members.map((m) => ({
        id: m.id,
        user_id: m.user_id,
        user_full_name: m.user_full_name || "Member",
        user_email: m.user_email || "",
        role: m.role,
        joined_date: m.joined_date || "",
      })),
      invitations,
      my_role: mine.role,
      my_user_id: context.user.id,
    };
  });

export const listCircleMembers = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const svc = svcOf(context);
    const memberships = await myMemberships(svc, context.user.id);
    if (!memberships.length) return { circles: [] };
    const ids = memberships.map((m) => m.group_id);
    const all = rows(
      await svc.entities.GroupMembership.filter(
        { group_id: { $in: ids }, membership_status: "active" },
        { limit: 500 },
      ),
    );
    return {
      circles: memberships.map((mine) => ({
        group_id: mine.group_id,
        group_name: mine.group_name || "Family circle",
        my_role: mine.role,
        members: all
          .filter((m) => m.group_id === mine.group_id && m.user_id !== context.user.id)
          .map((m) => ({ user_id: m.user_id, user_full_name: m.user_full_name || "Member" })),
      })),
    };
  });

export const createGroup = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      group_name: z.string().trim().min(2, "Give your circle a name").max(60),
      description: z.string().trim().max(300).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const svc = svcOf(context);
    const name = displayName(context.user);
    const group = await svc.entities.FamilyGroup.create({
      group_name: data.group_name,
      description: data.description || "",
      owner_id: context.user.id,
      owner_name: name,
      is_demo: false,
    });
    await svc.entities.GroupMembership.create({
      group_id: group.id,
      group_name: group.group_name,
      user_id: context.user.id,
      user_full_name: name,
      user_email: context.user.email,
      role: "owner",
      membership_status: "active",
      joined_date: nowIso(),
      is_demo: false,
    });
    await writeAudit(svc, {
      actorId: context.user.id,
      actorName: name,
      groupId: group.id,
      groupName: group.group_name,
      actionType: "group_created",
      recordId: group.id,
      description: `Created the family circle "${group.group_name}"`,
    });
    return { id: group.id, group_name: group.group_name };
  });

export const inviteMember = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ groupId: z.string().min(1), email: emailSchema }))
  .handler(async ({ data, context }) => {
    const svc = svcOf(context);
    await requireGroupAdmin(svc, data.groupId, context.user.id);
    const group = await svc.entities.FamilyGroup.get(data.groupId);
    const email = data.email;

    if (email === (context.user.email || "").toLowerCase()) {
      throw new Error("You are already in this circle.");
    }

    // The User entity has no paged (cursor) form — a plain filter returns the matches.
    const accounts = await svc.entities.User.filter({ email });
    const invitee = (Array.isArray(accounts) ? accounts : rows(accounts))[0] || null;

    if (invitee) {
      const alreadyMember = rows(
        await svc.entities.GroupMembership.filter(
          { group_id: data.groupId, user_id: invitee.id, membership_status: "active" },
          { limit: 1 },
        ),
      )[0];
      if (alreadyMember) throw new Error("That person is already a member of this circle.");
    }

    const pending = rows(
      await svc.entities.FamilyInvitation.filter(
        { group_id: data.groupId, invitee_email: email, invitation_status: "pending" },
        { limit: 1 },
      ),
    )[0];
    if (pending) throw new Error("An invitation is already pending for that email address.");

    // A brand-new email gets a real app invitation (role must be "user" or "admin";
    // the circle role is carried by the FamilyInvitation record, not the user).
    if (!invitee) {
      try {
        await context.getBase44().asServiceRole.users.inviteUser(email, "user");
      } catch (err) {
        const message = String(err?.message || "");
        if (!/already/i.test(message)) {
          throw new Error(message || "That email address could not be invited. Check it and try again.");
        }
      }
    }

    const invitation = await svc.entities.FamilyInvitation.create({
      group_id: group.id,
      group_name: group.group_name,
      inviter_id: context.user.id,
      inviter_name: displayName(context.user),
      invitee_email: email,
      invitee_name: invitee?.full_name || email,
      invitee_user_id: invitee?.id || "",
      invitation_status: "pending",
      expiration_date: daysFromNow(7),
      is_demo: false,
    });

    if (invitee) {
      await notify(svc, {
        recipientId: invitee.id,
        type: "invitation",
        title: "Family circle invitation",
        message: `${displayName(context.user)} invited you to join "${group.group_name}".`,
        recordId: invitation.id,
        page: "/circles",
      });
    }
    await writeAudit(svc, {
      actorId: context.user.id,
      actorName: displayName(context.user),
      groupId: group.id,
      groupName: group.group_name,
      actionType: "invitation_sent",
      recordId: invitation.id,
      description: `Invited ${email} to "${group.group_name}"`,
    });

    return { id: invitation.id, invitee_email: email };
  });

export const listMyInvitations = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const svc = svcOf(context);
    const email = (context.user.email || "").toLowerCase();
    const items = rows(
      await svc.entities.FamilyInvitation.filter(
        { invitee_email: email, invitation_status: "pending" },
        { limit: 50, sort: "-created_date" },
      ),
    );
    const live = [];
    for (const invitation of items) {
      if (invitation.expiration_date && invitation.expiration_date < nowIso()) {
        await svc.entities.FamilyInvitation.update(invitation.id, { invitation_status: "expired" });
        continue;
      }
      live.push(invitation);
    }
    return { invitations: live };
  });

export const respondInvitation = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ invitationId: z.string().min(1), accept: z.boolean() }))
  .handler(async ({ data, context }) => {
    const svc = svcOf(context);
    const invitation = await svc.entities.FamilyInvitation.get(data.invitationId);
    const email = (context.user.email || "").toLowerCase();

    if ((invitation.invitee_email || "").toLowerCase() !== email) {
      throw new Error("This invitation is not addressed to your account.");
    }
    if (invitation.invitation_status !== "pending") {
      throw new Error("This invitation has already been handled.");
    }
    if (invitation.expiration_date && invitation.expiration_date < nowIso()) {
      await svc.entities.FamilyInvitation.update(invitation.id, { invitation_status: "expired" });
      throw new Error("This invitation has expired. Ask the circle owner to send a new one.");
    }

    const me = displayName(context.user);

    if (!data.accept) {
      await svc.entities.FamilyInvitation.update(invitation.id, { invitation_status: "rejected" });
      await notify(svc, {
        recipientId: invitation.inviter_id,
        type: "invitation_rejected",
        title: "Invitation declined",
        message: `${me} declined your invitation to "${invitation.group_name}".`,
        recordId: invitation.id,
        page: `/circles/${invitation.group_id}`,
      });
      await writeAudit(svc, {
        actorId: context.user.id,
        actorName: me,
        groupId: invitation.group_id,
        groupName: invitation.group_name,
        actionType: "invitation_rejected",
        recordId: invitation.id,
        description: `${me} declined an invitation to "${invitation.group_name}"`,
      });
      return { joined: false };
    }

    const existing = rows(
      await svc.entities.GroupMembership.filter(
        { group_id: invitation.group_id, user_id: context.user.id, membership_status: "active" },
        { limit: 1 },
      ),
    )[0];

    if (!existing) {
      await svc.entities.GroupMembership.create({
        group_id: invitation.group_id,
        group_name: invitation.group_name,
        user_id: context.user.id,
        user_full_name: me,
        user_email: context.user.email,
        role: "member",
        membership_status: "active",
        joined_date: nowIso(),
        is_demo: !!invitation.is_demo,
      });
    }
    await svc.entities.FamilyInvitation.update(invitation.id, {
      invitation_status: "accepted",
      invitee_user_id: context.user.id,
      invitee_name: me,
    });
    await notify(svc, {
      recipientId: invitation.inviter_id,
      type: "invitation_accepted",
      title: "Invitation accepted",
      message: `${me} joined "${invitation.group_name}".`,
      recordId: invitation.id,
      page: `/circles/${invitation.group_id}`,
    });
    await writeAudit(svc, {
      actorId: context.user.id,
      actorName: me,
      groupId: invitation.group_id,
      groupName: invitation.group_name,
      actionType: "invitation_accepted",
      recordId: invitation.id,
      description: `${me} joined "${invitation.group_name}"`,
    });

    return { joined: true, groupId: invitation.group_id };
  });

export const cancelInvitation = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ invitationId: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    const svc = svcOf(context);
    const invitation = await svc.entities.FamilyInvitation.get(data.invitationId);
    await requireGroupAdmin(svc, invitation.group_id, context.user.id);
    if (invitation.invitation_status !== "pending") {
      throw new Error("This invitation is no longer pending.");
    }
    await svc.entities.FamilyInvitation.update(invitation.id, { invitation_status: "cancelled" });
    await writeAudit(svc, {
      actorId: context.user.id,
      actorName: displayName(context.user),
      groupId: invitation.group_id,
      groupName: invitation.group_name,
      actionType: "invitation_cancelled",
      recordId: invitation.id,
      description: `Cancelled the invitation for ${invitation.invitee_email}`,
    });
    return { ok: true };
  });

export const setMemberRole = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      groupId: z.string().min(1),
      memberUserId: z.string().min(1),
      role: z.enum(["admin", "member"]),
    }),
  )
  .handler(async ({ data, context }) => {
    const svc = svcOf(context);
    const mine = await requireMember(svc, data.groupId, context.user.id);
    if (mine.role !== "owner") throw new Error("Only the circle owner can change member roles.");
    if (data.memberUserId === context.user.id) throw new Error("You cannot change your own role.");

    const target = await activeMembership(svc, data.groupId, data.memberUserId);
    if (!target) throw new Error("That person is not an active member of this circle.");

    await svc.entities.GroupMembership.update(target.id, { role: data.role });
    const group = await svc.entities.FamilyGroup.get(data.groupId);
    await notify(svc, {
      recipientId: data.memberUserId,
      type: "security_alert",
      title: "Circle role updated",
      message:
        data.role === "admin"
          ? `You are now a family administrator of "${group.group_name}".`
          : `Your administrator role in "${group.group_name}" was removed.`,
      recordId: group.id,
      page: `/circles/${group.id}`,
    });
    await writeAudit(svc, {
      actorId: context.user.id,
      actorName: displayName(context.user),
      groupId: group.id,
      groupName: group.group_name,
      actionType: "permission_changed",
      recordId: target.user_id,
      description: `${displayName(context.user)} set ${target.user_full_name || "a member"} to ${data.role} in "${group.group_name}"`,
    });
    return { ok: true };
  });

export const removeMember = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ groupId: z.string().min(1), memberUserId: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    const svc = svcOf(context);
    const mine = await requireGroupAdmin(svc, data.groupId, context.user.id);
    if (data.memberUserId === context.user.id) throw new Error("Use “Leave circle” to leave yourself.");

    const target = await activeMembership(svc, data.groupId, data.memberUserId);
    if (!target) throw new Error("That person is not an active member of this circle.");
    if (target.role === "owner") throw new Error("The circle owner cannot be removed.");
    if (target.role === "admin" && mine.role !== "owner") {
      throw new Error("Only the circle owner can remove a family administrator.");
    }

    await svc.entities.GroupMembership.update(target.id, {
      membership_status: "removed",
      role: "member",
    });
    const group = await svc.entities.FamilyGroup.get(data.groupId);
    await notify(svc, {
      recipientId: data.memberUserId,
      type: "security_alert",
      title: "Removed from a circle",
      message: `You were removed from "${group.group_name}".`,
      recordId: group.id,
      page: "/circles",
    });
    await writeAudit(svc, {
      actorId: context.user.id,
      actorName: displayName(context.user),
      groupId: group.id,
      groupName: group.group_name,
      actionType: "member_removed",
      recordId: target.user_id,
      description: `${displayName(context.user)} removed ${target.user_full_name || "a member"} from "${group.group_name}"`,
    });
    return { ok: true };
  });

export const leaveGroup = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ groupId: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    const svc = svcOf(context);
    const mine = await requireMember(svc, data.groupId, context.user.id);
    const group = await svc.entities.FamilyGroup.get(data.groupId);
    const others = rows(
      await svc.entities.GroupMembership.filter(
        { group_id: data.groupId, membership_status: "active" },
        { limit: 200 },
      ),
    ).filter((m) => m.user_id !== context.user.id);

    if (mine.role === "owner" && others.length) {
      throw new Error(
        "You own this circle. Make someone else an administrator and remove the other members before you leave.",
      );
    }

    await svc.entities.GroupMembership.update(mine.id, { membership_status: "left" });
    for (const member of others) {
      await notify(svc, {
        recipientId: member.user_id,
        type: "security_alert",
        title: "A member left the circle",
        message: `${displayName(context.user)} left "${group.group_name}".`,
        recordId: group.id,
        page: `/circles/${group.id}`,
      });
    }
    await writeAudit(svc, {
      actorId: context.user.id,
      actorName: displayName(context.user),
      groupId: group.id,
      groupName: group.group_name,
      actionType: "member_left",
      recordId: mine.id,
      description: `${displayName(context.user)} left "${group.group_name}"`,
    });
    return { ok: true };
  });