/**
 * Server-only helpers shared by every TrustCircle server function.
 * All authorisation decisions live here or in the function that calls it —
 * never in the browser.
 */

export const rows = (res) => (Array.isArray(res) ? res : res?.items ?? []);
export const nowIso = () => new Date().toISOString();
export const daysFromNow = (days) => new Date(Date.now() + days * 86400000).toISOString();

export function displayName(user) {
  return user?.full_name || user?.email || "Member";
}

export function svcOf(context) {
  return context.getBase44().asServiceRole;
}

export async function ensureProfile(svc, user) {
  const found = rows(await svc.entities.UserProfile.filter({ user_id: user.id }, { limit: 1 }))[0];
  if (found) return found;
  return await svc.entities.UserProfile.create({
    user_id: user.id,
    full_name: displayName(user),
    email: user.email,
    notify_email: true,
    notify_in_app: true,
    deletion_requested: false,
  });
}

export async function activeMembership(svc, groupId, userId) {
  const res = await svc.entities.GroupMembership.filter(
    { group_id: groupId, user_id: userId, membership_status: "active" },
    { limit: 1 },
  );
  return rows(res)[0] ?? null;
}

export async function requireMember(svc, groupId, userId) {
  const membership = await activeMembership(svc, groupId, userId);
  if (!membership) throw new Error("You are not an active member of this family circle.");
  return membership;
}

export async function requireGroupAdmin(svc, groupId, userId) {
  const membership = await requireMember(svc, groupId, userId);
  if (!["owner", "admin"].includes(membership.role)) {
    throw new Error("Only the circle owner or a family administrator can do that.");
  }
  return membership;
}

export async function myMemberships(svc, userId) {
  return rows(
    await svc.entities.GroupMembership.filter(
      { user_id: userId, membership_status: "active" },
      { limit: 200 },
    ),
  );
}

export async function myGroupIds(svc, userId) {
  return (await myMemberships(svc, userId)).map((m) => m.group_id);
}

export async function adminGroupIds(svc, userId) {
  return (await myMemberships(svc, userId))
    .filter((m) => ["owner", "admin"].includes(m.role))
    .map((m) => m.group_id);
}

export async function writeAudit(
  svc,
  { actorId, actorName, groupId = null, groupName = null, actionType, recordId = null, description, isDemo = false },
) {
  await svc.entities.AuditLog.create({
    actor_id: actorId,
    actor_name: actorName,
    group_id: groupId,
    group_name: groupName,
    action_type: actionType,
    related_record_id: recordId,
    event_description: description,
    is_demo: !!isDemo,
  });
}

export async function notify(
  svc,
  { recipientId, type, title, message, recordId = null, page = null, isDemo = false },
) {
  if (!recipientId) return;
  await svc.entities.Notification.create({
    recipient_id: recipientId,
    notification_type: type,
    title,
    message,
    related_record_id: recordId,
    related_page: page,
    is_read: false,
    is_demo: !!isDemo,
  });
}

const APP_URL = "https://trust-circle-family.base44.app";

const escapeHtml = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );

/**
 * Sends a transactional confirmation email to the app user who owns `recipientId`.
 * Respects the user's "email notifications" preference on their profile and never
 * throws: a mail failure must not roll back the record that was just created.
 */
export async function sendConfirmationEmail(
  svc,
  { recipientId, to = null, subject, heading, intro = "", lines = [], reference = null, page = "/" },
) {
  try {
    const profile = recipientId
      ? rows(await svc.entities.UserProfile.filter({ user_id: recipientId }, { limit: 1 }))[0]
      : null;
    if (profile && profile.notify_email === false) return { sent: false, reason: "opted_out" };

    const address = to || profile?.email;
    if (!address) return { sent: false, reason: "no_address" };

    const url = `${APP_URL}${page}`;
    const detail = [
      ...(reference ? [["Reference", reference]] : []),
      ...lines.map((line) => [line.label, line.value]),
    ].filter(([, value]) => value);

    const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#FAFAFA;font-family:Helvetica,Arial,sans-serif;color:#171717">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e5e5e5;border-radius:14px">
    <tr><td style="padding:28px 28px 8px">
      <div style="font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#a16207;font-weight:700">TrustCircle</div>
      <h1 style="margin:12px 0 0;font-size:21px;line-height:1.3;color:#171717">${escapeHtml(heading)}</h1>
      ${intro ? `<p style="margin:10px 0 0;font-size:14px;line-height:1.6;color:#525252">${escapeHtml(intro)}</p>` : ""}
    </td></tr>
    ${
      detail.length
        ? `<tr><td style="padding:8px 28px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e5e5e5">${detail
            .map(
              ([label, value]) =>
                `<tr><td style="padding:10px 0;font-size:13px;color:#737373;width:38%">${escapeHtml(label)}</td><td style="padding:10px 0;font-size:13px;color:#171717;font-weight:600">${escapeHtml(value)}</td></tr>`,
            )
            .join("")}</table></td></tr>`
        : ""
    }
    <tr><td style="padding:16px 28px 28px">
      <a href="${escapeHtml(url)}" style="display:inline-block;background:#F59E0B;color:#171717;text-decoration:none;font-size:14px;font-weight:600;padding:11px 18px;border-radius:10px">Open TrustCircle</a>
      <p style="margin:18px 0 0;font-size:12px;line-height:1.6;color:#a3a3a3">This is an automated confirmation. Verification confirms an account responded — never a person's physical identity.</p>
    </td></tr>
  </table>
</body></html>`;

    const text = [
      heading,
      intro,
      ...detail.map(([label, value]) => `${label}: ${value}`),
      `Open TrustCircle: ${url}`,
    ]
      .filter(Boolean)
      .join("\n");

    await svc.integrations.Core.SendEmail({
      to: address,
      subject,
      html,
      text,
      category: "transactional",
    });
    return { sent: true };
  } catch (error) {
    console.error("Confirmation email failed:", error?.message);
    return { sent: false, reason: "error" };
  }
}

export function newChallenge() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function hashChallenge(secret) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function reference(prefix) {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  const tail = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
  return `${prefix}-${tail}`;
}

/**
 * Lazily moves past-due pending records to `expired`, scoped to the caller's
 * circles. Notifies the requester so nothing silently disappears.
 */
export async function expireStale(svc, entityName, statusField, groupIds, page) {
  if (!groupIds.length) return;
  const query = {
    group_id: { $in: groupIds },
    [statusField]: "pending",
    expiration_date: { $lt: nowIso() },
  };
  const stale = rows(await svc.entities[entityName].filter(query, { limit: 200 }));
  if (!stale.length) return;
  await svc.entities[entityName].updateMany(query, { $set: { [statusField]: "expired" } });
  for (const record of stale) {
    await notify(svc, {
      recipientId: record.requester_id,
      type: "security_alert",
      title: "Request expired",
      message: `A request to ${record.recipient_name || "a family member"} expired without a response.`,
      recordId: record.id,
      page,
      isDemo: !!record.is_demo,
    });
  }
}

export async function countOf(entity, query) {
  try {
    return await entity.count(query);
  } catch {
    return 0;
  }
}