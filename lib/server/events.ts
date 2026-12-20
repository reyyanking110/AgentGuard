import { requireServiceClient } from "./auth";
import type { ActivityEvent } from "@/lib/types";

export interface SecurityEventInput {
  userId: string;
  agentId?: string | null;
  agentName: string;
  action: ActivityEvent["action"];
  title: string;
  detail: string;
  status: ActivityEvent["status"];
  amount?: number;
  sensitiveTypes?: string[];
  metadata?: Record<string, string>;
  source?: string;
  requestId?: string;
  approvalId?: string;
}

/** Server-only audit writer. Never accept raw payloads or credentials here. */
export async function recordSecurityEvent(input: SecurityEventInput) {
  const supabase = requireServiceClient();
  const { error } = await supabase.from("agentguard_activity_events").insert({
    user_id: input.userId,
    agent_id: input.agentId || null,
    agent_name: input.agentName,
    action: input.action,
    title: input.title,
    detail: input.detail,
    status: input.status,
    amount: input.amount ?? null,
    sensitive_types: input.sensitiveTypes || [],
    metadata: input.metadata || {},
    source: input.source || "dashboard",
    request_id: input.requestId || null,
    approval_id: input.approvalId || null,
  });
  if (error) throw new Error(`Audit event could not be saved: ${error.message}`);
}
