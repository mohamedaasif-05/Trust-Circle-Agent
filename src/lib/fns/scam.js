import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import {
  adminGroupIds,
  displayName,
  notify,
  reference,
  requireMember,
  rows,
  sendConfirmationEmail,
  svcOf,
  writeAudit,
} from "@/lib/trust.server";

const scamCategories = [
  "impersonation",
  "fake_emergency",
  "suspicious_call",
  "suspicious_message",
  "fake_social_account",
  "account_takeover",
  "other",
];

const statuses = ["submitted", "under_review", "resolved", "closed"];

export const listReports = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const svc = svcOf(context);
    const me = context.user.id;
    const adminIds = await adminGroupIds(svc, me);
    const query = adminIds.length
      ? { $or: [{ reporter_id: me }, { group_id: { $in: adminIds } }] }
      : { reporter_id: me };
    const items = rows(
      await svc.entities.ScamReport.filter(query, { limit: 100, sort: "-created_date" }),
    );
    return { items, meId: me, canReview: adminIds.length > 0 || context.user.role === "admin" };
  });

export const createReport = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      groupId: z.string().optional(),
      scamCategory: z.enum(scamCategories),
      description: z.string().trim().min(10, "Describe what happened").max(2000),
      incidentDate: z.string().max(40).optional(),
      relatedMemberName: z.string().trim().max(80).optional(),
      evidenceFile: z.string().max(1000).optional(),
      evidenceFileName: z.string().max(200).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const svc = svcOf(context);
    let group = null;
    if (data.groupId) {
      await requireMember(svc, data.groupId, context.user.id);
      group = await svc.entities.FamilyGroup.get(data.groupId);
    }

    const record = await svc.entities.ScamReport.create({
      report_reference: reference("SR"),
      reporter_id: context.user.id,
      reporter_name: displayName(context.user),
      group_id: group?.id ?? null,
      group_name: group?.group_name ?? "",
      scam_category: data.scamCategory,
      description: data.description,
      incident_date: data.incidentDate || "",
      related_member_name: data.relatedMemberName || "",
      evidence_file: data.evidenceFile || "",
      evidence_file_name: data.evidenceFileName || "",
      report_status: "submitted",
      is_demo: false,
    });

    await writeAudit(svc, {
      actorId: context.user.id,
      actorName: displayName(context.user),
      groupId: group?.id ?? null,
      groupName: group?.group_name ?? null,
      actionType: "scam_report_created",
      recordId: record.id,
      description: `Filed scam report ${record.report_reference} (${data.scamCategory})`,
    });
    await sendConfirmationEmail(svc, {
      recipientId: context.user.id,
      subject: `Scam report ${record.report_reference} received`,
      heading: "We received your scam report",
      intro: "Your report is saved and will be reviewed. Keep the reference below for follow-up.",
      reference: record.report_reference,
      lines: [
        { label: "Category", value: data.scamCategory.replace(/_/g, " ") },
        { label: "Circle", value: group?.group_name || "Not linked to a circle" },
        { label: "Status", value: "Submitted" },
      ],
      page: "/reports",
    });

    return { id: record.id, reference: record.report_reference };
  });

export const updateReportStatus = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: z.string().min(1),
      status: z.enum(statuses),
      note: z.string().trim().max(500).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const svc = svcOf(context);
    const report = await svc.entities.ScamReport.get(data.id);

    if (context.user.role !== "admin") {
      if (!report.group_id) throw new Error("Only an administrator can review this report.");
      const adminIds = await adminGroupIds(svc, context.user.id);
      if (!adminIds.includes(report.group_id)) {
        throw new Error("Only a circle administrator can review this report.");
      }
    }

    await svc.entities.ScamReport.update(report.id, {
      report_status: data.status,
      reviewer_id: context.user.id,
      reviewer_note: data.note || report.reviewer_note || "",
    });
    await notify(svc, {
      recipientId: report.reporter_id,
      type: "scam_report_update",
      title: "Report status updated",
      message: `Report ${report.report_reference} is now "${data.status.replace("_", " ")}".`,
      recordId: report.id,
      page: "/reports",
    });
    await writeAudit(svc, {
      actorId: context.user.id,
      actorName: displayName(context.user),
      groupId: report.group_id,
      actionType: "scam_report_reviewed",
      recordId: report.id,
      description: `Set report ${report.report_reference} to ${data.status}`,
      isDemo: !!report.is_demo,
    });
    return { ok: true };
  });

export const getEvidenceUrl = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    const svc = svcOf(context);
    const report = await svc.entities.ScamReport.get(data.id);
    const allowed = new Set([report.reporter_id]);

    if (context.user.role !== "admin") {
      const adminIds = await adminGroupIds(svc, context.user.id);
      if (!report.group_id || !adminIds.includes(report.group_id)) {
        if (!allowed.has(context.user.id)) {
          throw new Error("Evidence is only available to the reporter and circle administrators.");
        }
      }
    }
    if (!report.evidence_file) throw new Error("This report has no evidence attached.");

    const { signed_url } = await svc.integrations.Core.CreateFileSignedUrl({
      file_uri: report.evidence_file,
      expires_in: 600,
    });
    return { url: signed_url, name: report.evidence_file_name || "evidence" };
  });