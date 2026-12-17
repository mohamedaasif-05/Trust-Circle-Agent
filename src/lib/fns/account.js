import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import {
  displayName,
  ensureProfile,
  myMemberships,
  nowIso,
  svcOf,
  writeAudit,
} from "@/lib/trust.server";

export const getSession = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const svc = svcOf(context);
    const profile = await ensureProfile(svc, context.user);
    const memberships = await myMemberships(svc, context.user.id);

    let profileImageUrl = "";
    if (profile.profile_image) {
      try {
        const signed = await svc.integrations.Core.CreateFileSignedUrl({
          file_uri: profile.profile_image,
          expires_in: 3600,
        });
        profileImageUrl = signed.signed_url;
      } catch {
        profileImageUrl = "";
      }
    }

    return {
      user: {
        id: context.user.id,
        email: context.user.email,
        full_name: context.user.full_name || "",
        role: context.user.role,
        created_date: context.user.created_date || null,
      },
      profile: { ...profile, profile_image_url: profileImageUrl },
      group_count: memberships.length,
    };
  });

export const saveProfile = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      full_name: z.string().trim().min(2, "Your name needs at least 2 characters").max(80),
      profile_image: z.string().max(2000).optional(),
      notify_email: z.boolean().optional(),
      notify_in_app: z.boolean().optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const svc = svcOf(context);
    const profile = await ensureProfile(svc, context.user);
    const patch = {
      full_name: data.full_name,
      notify_email: data.notify_email ?? profile.notify_email ?? true,
      notify_in_app: data.notify_in_app ?? profile.notify_in_app ?? true,
    };
    if (data.profile_image !== undefined) patch.profile_image = data.profile_image;

    const updated = await svc.entities.UserProfile.update(profile.id, patch);
    await svc.entities.GroupMembership.updateMany(
      { user_id: context.user.id },
      { $set: { user_full_name: data.full_name } },
    );
    try {
      await svc.entities.User.update(context.user.id, { full_name: data.full_name });
    } catch {
      // The profile remains the source of truth for the app UI.
    }
    await writeAudit(svc, {
      actorId: context.user.id,
      actorName: data.full_name,
      actionType: "profile_updated",
      description: "Updated their profile details",
    });
    return updated;
  });

export const requestAccountDeletion = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const svc = svcOf(context);
    const profile = await ensureProfile(svc, context.user);
    await svc.entities.UserProfile.update(profile.id, {
      deletion_requested: true,
      deletion_requested_date: nowIso(),
    });
    await writeAudit(svc, {
      actorId: context.user.id,
      actorName: displayName(context.user),
      actionType: "deletion_requested",
      description: "Requested deletion of their TrustCircle account",
    });
    return { ok: true };
  });