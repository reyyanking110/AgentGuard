import { createHash, randomBytes } from "node:crypto";
import { HttpError, requireServiceClient, requireUser } from "./auth";
import { recordSecurityEvent } from "./events";
import { mapAgent, type AgentRow } from "./models";
import type { AgentProvider } from "@/lib/types";

export interface AgentRegistrationInput {
  name: string;
  provider: AgentProvider;
  category?: string;
  description?: string;
  permissions?: Array<"read" | "send" | "delete" | "purchase" | "access" | "*">;
}

export interface AgentPatch {
  status?: "active" | "paused" | "revoked" | "pending";
  permissions?: string[];
  name?: string;
  description?: string;
}

function newVirtualKey() {
  const plaintext = `ag_live_${randomBytes(24).toString("base64url")}`;
  return {
    plaintext,
    prefix: plaintext.slice(0, 14),
    hash: createHash("sha256").update(plaintext).digest("hex"),
  };
}

async function ownedAgent(userId: string, agentId: string) {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("agentguard_agents").select("*")
    .eq("id", agentId).eq("user_id", userId).maybeSingle();
  if (error) throw new HttpError(500, "DATABASE_ERROR", "Agent lookup failed.");
  if (!data) throw new HttpError(404, "AGENT_NOT_FOUND", "Agent not found.");
  return data as AgentRow;
}

export async function registerAgent(input: AgentRegistrationInput) {
  const { user } = await requireUser();
  const service = requireServiceClient();
  const isGoogle = input.provider === "google";
  const key = isGoogle ? null : newVirtualKey();
  const permissions = input.permissions || ["read", "send", "access"];
  const { data, error } = await service.from("agentguard_agents").insert({
    user_id: user.id,
    name: input.name,
    provider: input.provider,
    category: input.category || (isGoogle ? "Google integration" : "MCP agent"),
    description: input.description || (isGoogle ? "Google OAuth setup required" : "Registered for AgentGuard gateway authorization"),
    status: isGoogle ? "pending" : "active",
    permissions,
    icon: isGoogle ? "mail" : input.provider === "custom" ? "code" : "sparkles",
    color: isGoogle ? "blue" : "green",
    key_prefix: key?.prefix || "",
  }).select("*").single();
  if (error || !data) throw new HttpError(500, "DATABASE_ERROR", "Agent could not be registered.");
  const agent = data as AgentRow;

  if (key) {
    const { error: keyError } = await service.from("agentguard_gateway_keys").insert({
      agent_id: agent.id,
      user_id: user.id,
      key_hash: key.hash,
      key_prefix: key.prefix,
      status: "active",
    });
    if (keyError) throw new HttpError(500, "DATABASE_ERROR", "Virtual key could not be created.");
  }

  await recordSecurityEvent({
    userId: user.id,
    agentId: agent.id,
    agentName: agent.name,
    action: "access",
    title: isGoogle ? "Google agent setup started" : "Agent registered with AgentGuard",
    detail: isGoogle ? "OAuth setup is pending; no provider connection is claimed." : "Persistent agent record and scoped virtual key created.",
    status: isGoogle ? "review" : "allowed",
    metadata: { provider: input.provider },
    source: "dashboard",
  });

  return {
    agent: mapAgent(agent),
    virtualKey: key?.plaintext,
    oauthUrl: isGoogle ? `/api/integrations/google/start?agentId=${agent.id}` : undefined,
  };
}

export async function updateAgent(agentId: string, patch: AgentPatch) {
  const { user } = await requireUser();
  const existing = await ownedAgent(user.id, agentId);
  const service = requireServiceClient();
  if (patch.status === "active" && existing.status === "revoked") {
    throw new HttpError(400, "AGENT_REVOKED", "Revoked agents cannot be resumed. Register a new agent to reconnect.");
  }
  if (patch.status === "active" && existing.status === "pending" && existing.provider === "google") {
    const { data: credential, error } = await service.from("agentguard_integration_credentials").select("id")
      .eq("user_id", user.id).eq("agent_id", agentId).eq("status", "active").maybeSingle();
    if (error) throw new HttpError(500, "DATABASE_ERROR", "Credential lookup failed.");
    if (!credential) throw new HttpError(400, "OAUTH_REQUIRED", "Complete Google OAuth before activating this agent.");
  }
  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.status) updates.status = patch.status;
  if (patch.permissions) updates.permissions = patch.permissions;
  if (patch.name) updates.name = patch.name.trim();
  if (patch.description !== undefined) updates.description = patch.description.trim();
  const { data, error } = await service.from("agentguard_agents").update(updates)
    .eq("id", agentId).eq("user_id", user.id).select("*").single();
  if (error || !data) throw new HttpError(500, "DATABASE_ERROR", "Agent could not be updated.");
  if (patch.status === "revoked") {
    const { error: keyError } = await service.from("agentguard_gateway_keys").update({ status: "revoked", revoked_at: new Date().toISOString() })
      .eq("agent_id", agentId).eq("user_id", user.id).eq("status", "active");
    if (keyError) throw new HttpError(500, "DATABASE_ERROR", "Agent keys could not be revoked.");
  }
  const agent = data as AgentRow;
  await recordSecurityEvent({
    userId: user.id,
    agentId: agent.id,
    agentName: agent.name,
    action: "rule",
    title: patch.status ? `Agent status changed to ${patch.status}` : "Agent permissions updated",
    detail: "Authorized dashboard update recorded; no external provider action was performed.",
    status: "allowed",
    metadata: patch.status ? { status: patch.status } : { permissions: (patch.permissions || []).join(",") },
    source: "dashboard",
  });
  return mapAgent(agent);
}

export async function rotateAgentKey(agentId: string) {
  const { user } = await requireUser();
  const existing = await ownedAgent(user.id, agentId);
  if (existing.status === "revoked") throw new HttpError(400, "AGENT_REVOKED", "Reconnect the agent before rotating its key.");
  if (existing.provider === "google") {
    const service = requireServiceClient();
    const { data: credential, error } = await service.from("agentguard_integration_credentials").select("id")
      .eq("user_id", user.id).eq("agent_id", agentId).eq("status", "active").maybeSingle();
    if (error) throw new HttpError(500, "DATABASE_ERROR", "Credential lookup failed.");
    if (!credential) throw new HttpError(400, "OAUTH_REQUIRED", "Complete Google OAuth before creating a virtual key.");
  }
  const service = requireServiceClient();
  const key = newVirtualKey();
  await service.from("agentguard_gateway_keys").update({ status: "revoked", revoked_at: new Date().toISOString() })
    .eq("agent_id", agentId).eq("user_id", user.id).eq("status", "active");
  const { error: keyError } = await service.from("agentguard_gateway_keys").insert({
    agent_id: agentId,
    user_id: user.id,
    key_hash: key.hash,
    key_prefix: key.prefix,
    status: "active",
  });
  if (keyError) throw new HttpError(500, "DATABASE_ERROR", "Virtual key could not be rotated.");
  const { data, error } = await service.from("agentguard_agents").update({ key_prefix: key.prefix, updated_at: new Date().toISOString() })
    .eq("id", agentId).eq("user_id", user.id).select("*").single();
  if (error || !data) throw new HttpError(500, "DATABASE_ERROR", "Agent key metadata could not be updated.");
  await recordSecurityEvent({
    userId: user.id,
    agentId,
    agentName: existing.name,
    action: "rule",
    title: "Virtual gateway key rotated",
    detail: "Previous keys revoked; only the new key hash was stored.",
    status: "allowed",
    source: "dashboard",
  });
  return { agent: mapAgent(data as AgentRow), virtualKey: key.plaintext };
}
