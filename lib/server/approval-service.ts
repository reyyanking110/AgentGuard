import { HttpError, requireServiceClient, requireUser } from "./auth";
import { recordSecurityEvent } from "./events";
import { mapApproval, type ApprovalRow } from "./models";
import type { ActivityEvent } from "@/lib/types";

export async function listApprovals() {
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase.from("agentguard_approval_requests").select("*")
    .eq("user_id", user.id).order("created_at", { ascending: false }).limit(50);
  if (error) throw new HttpError(500, "DATABASE_ERROR", "Approvals could not be loaded.");
  return (data || []) .map((row) => mapApproval(row as ApprovalRow));
}

export async function decideApproval(approvalId: string, decision: "approved" | "rejected") {
  const { user } = await requireUser();
  const service = requireServiceClient();
  let update = service.from("agentguard_approval_requests").update({
    status: decision,
    decided_by: user.id,
    decided_at: new Date().toISOString(),
  }).eq("id", approvalId).eq("user_id", user.id).eq("status", "pending");
  if (decision === "approved") update = update.gt("expires_at", new Date().toISOString());
  const { data, error } = await update.select("*").maybeSingle();
  if (error) throw new HttpError(500, "DATABASE_ERROR", "Approval could not be updated.");
  if (!data) throw new HttpError(409, "APPROVAL_NOT_PENDING", "Approval is expired, no longer pending, or does not belong to you.");
  const approval = data as ApprovalRow;
  await recordSecurityEvent({
    userId: user.id,
    agentId: approval.agent_id,
    agentName: approval.agent_name,
    action: approval.action as ActivityEvent["action"],
    title: `Action ${decision}`,
    detail: approval.reason,
    status: decision === "approved" ? "allowed" : "blocked",
    metadata: { approvalId: approval.id, decision },
    approvalId: approval.id,
    source: "dashboard",
  });
  return mapApproval(approval);
}
