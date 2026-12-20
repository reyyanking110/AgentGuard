import { createHash, randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { HttpError, requireServiceClient, requireUser } from "./auth";
import { ensureUserDefaults } from "./dashboard";
import { recordSecurityEvent } from "./events";
import { authorizeGateway, type GatewayEffects, type GatewayInput, type GatewayContext } from "./gateway-core";
import { mapPrivacy, type AgentRow, type ApprovalRow, type RuleRow, type SettingsRow } from "./models";

export interface GatewayIdentity {
  userId: string;
  db: SupabaseClient;
  service: SupabaseClient;
  agent?: AgentRow;
  via: "user" | "virtual_key";
}

function databaseError() {
  return new HttpError(500, "DATABASE_ERROR", "A database operation could not be completed.");
}

function hashVirtualKey(key: string) {
  return createHash("sha256").update(key).digest("hex");
}

export async function getUserGatewayIdentity(): Promise<GatewayIdentity> {
  const { supabase, user } = await requireUser();
  await ensureUserDefaults(user.id);
  return {
    userId: user.id,
    db: supabase as SupabaseClient,
    service: requireServiceClient(),
    via: "user",
  };
}

export async function getVirtualGatewayIdentity(request: Request): Promise<GatewayIdentity> {
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!token.startsWith("ag_live_")) throw new HttpError(401, "INVALID_GATEWAY_KEY", "A valid virtual gateway key is required.");
  const service = requireServiceClient();
  const { data: key, error } = await service
    .from("agentguard_gateway_keys")
    .select("*")
    .eq("key_hash", hashVirtualKey(token))
    .eq("status", "active")
    .maybeSingle();
  if (error) throw databaseError();
  if (!key) throw new HttpError(401, "INVALID_GATEWAY_KEY", "The virtual gateway key is invalid or revoked.");
  const { data: agent, error: agentError } = await service
    .from("agentguard_agents")
    .select("*")
    .eq("id", key.agent_id)
    .eq("user_id", key.user_id)
    .maybeSingle();
  if (agentError) throw databaseError();
  if (!agent) throw new HttpError(401, "INVALID_GATEWAY_KEY", "The virtual gateway key is invalid or revoked.");
  await ensureUserDefaults(key.user_id);
  // Last-used metadata is not a security decision and must not block the request.
  await service.from("agentguard_gateway_keys").update({ last_used_at: new Date().toISOString() }).eq("id", key.id);
  return {
    userId: key.user_id,
    db: service as SupabaseClient,
    service,
    agent: agent as AgentRow,
    via: "virtual_key",
  };
}

export async function getGatewayIdentity(request: Request): Promise<GatewayIdentity> {
  const authorization = request.headers.get("authorization");
  return authorization ? getVirtualGatewayIdentity(request) : getUserGatewayIdentity();
}

export async function getAgentForIdentity(identity: GatewayIdentity, agentId?: string): Promise<AgentRow> {
  if (identity.agent) return identity.agent;
  if (!agentId) throw new HttpError(400, "AGENT_REQUIRED", "An agentId is required.");
  const { data, error } = await identity.db
    .from("agentguard_agents")
    .select("*")
    .eq("id", agentId)
    .eq("user_id", identity.userId)
    .maybeSingle();
  if (error) throw databaseError();
  if (!data) throw new HttpError(404, "AGENT_NOT_FOUND", "Agent not found.");
  return data as AgentRow;
}

export async function getGatewayContext(identity: GatewayIdentity, agent: AgentRow, input: GatewayInput, source: GatewayContext["source"], requestId: string): Promise<GatewayContext> {
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const [settingsResult, rulesResult, purchaseResult] = await Promise.all([
    identity.db.from("agentguard_user_settings").select("*").eq("user_id", identity.userId).maybeSingle(),
    identity.db.from("agentguard_guard_rules").select("*").eq("user_id", identity.userId).order("created_at", { ascending: true }),
    identity.db.from("agentguard_activity_events").select("amount, status, source").eq("user_id", identity.userId).eq("action", "purchase").gte("created_at", monthStart.toISOString()).neq("source", "gateway_test"),
  ]);
  if (settingsResult.error || rulesResult.error || purchaseResult.error || !settingsResult.data) throw databaseError();
  const monthlySpend = (purchaseResult.data || [])
    .filter((event) => event.status === "allowed" || event.status === "redacted")
    .reduce((total, event) => total + (Number(event.amount) || 0), 0);
  return {
    agent,
    settings: settingsResult.data as SettingsRow,
    rules: (rulesResult.data || []) as RuleRow[],
    input,
    source,
    requestId,
    monthlySpend,
  };
}

export function makeGatewayEffects(identity: GatewayIdentity, agent: AgentRow): GatewayEffects {
  return {
    async isNewRecipient({ recipient }) {
      const email = recipient.trim().toLowerCase();
      const { data, error } = await identity.db
        .from("agentguard_recipients")
        .select("id")
        .eq("user_id", agent.user_id)
        .eq("agent_id", agent.id)
        .eq("email", email)
        .eq("verified", true)
        .maybeSingle();
      if (error) throw databaseError();
      return !data;
    },
    async createApproval({ userId, agentId, agentName, action, requestHash, redactedPayload, reason, expiresAt }) {
      const { data, error } = await identity.service.from("agentguard_approval_requests").insert({
        user_id: userId,
        agent_id: agentId,
        agent_name: agentName,
        action,
        request_hash: requestHash,
        redacted_payload: redactedPayload,
        reason,
        status: "pending",
        created_by: userId,
        expires_at: expiresAt.toISOString(),
      }).select("id").single();
      if (error || !data) throw new Error("Approval could not be created");
      return data.id as string;
    },
    async findApprovedApproval({ userId, agentId, requestHash, now }) {
      const { data, error } = await identity.service.from("agentguard_approval_requests").select("id")
        .eq("user_id", userId)
        .eq("agent_id", agentId)
        .eq("request_hash", requestHash)
        .eq("status", "approved")
        .gt("expires_at", now.toISOString())
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw databaseError();
      return data?.id || null;
    },
    async resolveApproval({ approvalId, userId, agentId, requestHash, now }) {
      const { data: row, error } = await identity.service.from("agentguard_approval_requests").select("*")
        .eq("id", approvalId)
        .eq("user_id", userId)
        .eq("agent_id", agentId)
        .eq("request_hash", requestHash)
        .maybeSingle();
      if (error) throw databaseError();
      if (!row) return "invalid";
      const approval = row as ApprovalRow;
      const expired = new Date(approval.expires_at).getTime() <= now.getTime();
      if (expired) {
        if (approval.status === "pending" || approval.status === "approved") {
          await identity.service.from("agentguard_approval_requests").update({ status: "expired" }).eq("id", approval.id).eq("user_id", userId);
        }
        return "invalid";
      }
      if (approval.status === "pending") return "pending";
      if (approval.status !== "approved") return "invalid";
      const { data: consumed, error: consumeError } = await identity.service.from("agentguard_approval_requests")
        .update({ status: "used" })
        .eq("id", approval.id)
        .eq("user_id", userId)
        .eq("status", "approved")
        .select("id");
      if (consumeError) throw databaseError();
      return consumed && consumed.length > 0 ? "consumed" : "invalid";
    },
    async recordRecipientAuthorization({ recipient, verified, now }) {
      const { error } = await identity.service.from("agentguard_recipients").upsert({
        user_id: agent.user_id,
        agent_id: agent.id,
        email: recipient.trim().toLowerCase(),
        verified,
        last_used_at: now.toISOString(),
      }, { onConflict: "user_id,agent_id,email" });
      if (error) throw databaseError();
    },
    async recordEvent(event) {
      await recordSecurityEvent(event);
    },
  };
}

export async function authorizeWithIdentity(identity: GatewayIdentity, input: GatewayInput, source: GatewayContext["source"], requestId: string) {
  const agent = await getAgentForIdentity(identity, identity.via === "virtual_key" ? identity.agent?.id : input.agentId);
  const context = await getGatewayContext(identity, agent, input, source, requestId);
  return authorizeGateway(context, makeGatewayEffects(identity, agent));
}

export async function authorizeUserGateway(input: GatewayInput) {
  const identity = await getUserGatewayIdentity();
  const result = await authorizeWithIdentity(identity, input, "gateway_test", randomUUID());
  return { result, identity };
}

/** Exposed for server-only integration code; never send decrypted values to a client. */
export function privacyForSettings(settings: SettingsRow) {
  return mapPrivacy(settings.privacy);
}
