import { createHash } from "node:crypto";
import { evaluateGuardrail, type GuardAction, type GuardResult } from "@/lib/guard";
import type { AgentRow, RuleRow, SettingsRow } from "./models";
import { mapPrivacy } from "./models";

export interface GatewayInput {
  agentId?: string;
  action: GuardAction;
  amount?: number;
  recipient?: string;
  data?: string;
  approvalId?: string;
}

export interface GatewayContext {
  agent: AgentRow;
  settings: SettingsRow;
  rules: RuleRow[];
  input: GatewayInput;
  source: "dashboard" | "mcp" | "gateway_test";
  requestId: string;
  monthlySpend?: number;
  now?: Date;
}

export interface GatewayEventInput {
  userId: string;
  agentId: string;
  agentName: string;
  action: GuardAction;
  title: string;
  detail: string;
  status: "allowed" | "blocked" | "review" | "redacted";
  amount?: number;
  sensitiveTypes?: string[];
  metadata?: Record<string, string>;
  source: string;
  requestId: string;
  approvalId?: string;
}

export interface GatewayEffects {
  isNewRecipient(input: { userId: string; agentId: string; recipient: string }): Promise<boolean>;
  createApproval(input: {
    userId: string;
    agentId: string;
    agentName: string;
    action: GuardAction;
    requestHash: string;
    redactedPayload: string;
    reason: string;
    expiresAt: Date;
  }): Promise<string>;
  resolveApproval(input: {
    approvalId: string;
    userId: string;
    agentId: string;
    requestHash: string;
    now: Date;
  }): Promise<"consumed" | "pending" | "invalid">;
  findApprovedApproval(input: {
    userId: string;
    agentId: string;
    requestHash: string;
    now: Date;
  }): Promise<string | null>;
  recordRecipientAuthorization(input: {
    userId: string;
    agentId: string;
    recipient: string;
    verified: boolean;
    now: Date;
  }): Promise<void>;
  recordEvent(input: GatewayEventInput): Promise<void>;
}

function canonicalRequest(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalRequest).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.entries(value as Record<string, unknown>)
      .filter(([, entry]) => entry !== undefined)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, entry]) => `${JSON.stringify(key)}:${canonicalRequest(entry)}`).join(",")}}`;
  }
  return JSON.stringify(value) || "null";
}

export function hashGatewayRequest(value: unknown) {
  return createHash("sha256").update(canonicalRequest(value)).digest("hex");
}

function ruleLimit(rule: RuleRow | undefined) {
  if (!rule?.enabled) return Number.POSITIVE_INFINITY;
  const configured = Number(rule.config?.limit ?? rule.value?.replace(/[^0-9.]/g, ""));
  // Invalid enabled limits fail closed for purchases.
  return Number.isFinite(configured) && configured >= 0 ? configured : 0;
}

function spendingLimit(rules: RuleRow[]) {
  const limits = rules
    .filter((rule) => rule.rule_type === "spend" && rule.enabled)
    .map((rule) => ruleLimit(rule));
  return limits.length > 0 ? Math.min(...limits) : Number.POSITIVE_INFINITY;
}

function activityFor(result: GuardResult, agentName: string, action: GuardAction) {
  const labels: Record<GuardAction, { allow: string; block: string }> = {
    read: { allow: "read", block: "reading" },
    send: { allow: "send", block: "sending" },
    delete: { allow: "delete", block: "deleting" },
    purchase: { allow: "make a purchase with", block: "making a purchase with" },
    access: { allow: "access", block: "accessing" },
  };
  if (result.decision === "allow") return `${agentName} was allowed to ${labels[action].allow} your data.`;
  if (result.decision === "block") return `${agentName} was blocked from ${labels[action].block} your data.`;
  return `${agentName} asked for approval to ${labels[action].allow} your data.`;
}

/**
 * Authorize one request using database-derived context. Effects are the only
 * database boundary; tests can verify policy behavior without a live provider.
 */
export async function authorizeGateway(context: GatewayContext, effects: GatewayEffects): Promise<GuardResult> {
  const { agent, settings, rules, input } = context;
  const now = context.now || new Date();
  const privacy = mapPrivacy(settings.privacy);
  const newRecipient = !settings.global_kill_switch && agent.status === "active" && input.action === "send" && Boolean(input.recipient)
    ? await effects.isNewRecipient({ userId: agent.user_id, agentId: agent.id, recipient: input.recipient || "" })
    : false;
  const requiresApproval = newRecipient;
  const base = evaluateGuardrail({
    agentName: agent.name,
    agentStatus: agent.status,
    action: input.action,
    amount: input.amount,
    recipient: input.recipient,
    requiresApproval,
    data: input.data,
    privacy,
    allowedActions: Array.isArray(agent.permissions) ? agent.permissions.filter((item): item is string => typeof item === "string") : [],
    globalKillSwitch: settings.global_kill_switch,
    monthlySpend: context.monthlySpend || 0,
    monthlySpendLimit: Math.max(0, Number(settings.monthly_spend_limit) || 0),
  }, {
    guardSpendingLimit: spendingLimit(rules),
    requireApproval: rules.some((rule) => rule.rule_type === "approval" && rule.enabled),
    reviewDeletes: rules.some((rule) => rule.rule_type === "delete" && rule.enabled),
  });
  const finalHash = hashGatewayRequest({
    agentId: agent.id,
    action: input.action,
    amount: input.amount,
    recipient: input.recipient,
    requiresApproval,
    data: base.redactedData,
  });
  let result: GuardResult = { ...base, requestHash: finalHash };
  let consumedApproval = false;
  let approvalId = input.approvalId;

  try {
    if (result.decision === "review") {
      // An approval is bound to the exact canonical request hash. If the user
      // approved it, retrying the identical request can consume it without
      // requiring the caller to copy an ID. Explicit IDs are never substituted.
      if (!approvalId) {
        approvalId = await effects.findApprovedApproval({
          userId: agent.user_id,
          agentId: agent.id,
          requestHash: finalHash,
          now,
        }) || undefined;
      }
      if (approvalId) {
        const resolution = await effects.resolveApproval({
          approvalId,
          userId: agent.user_id,
          agentId: agent.id,
          requestHash: finalHash,
          now,
        });
        if (resolution === "consumed") {
          result.decision = "allow";
          result.reason = "Allowed after your approval. The approval was valid for this request only.";
          result.approvalRequired = false;
          consumedApproval = true;
        } else if (resolution === "pending") {
          result.approvalId = approvalId;
        } else {
          result.decision = "block";
          result.reason = "Blocked — the approval is invalid, expired, rejected, or already used.";
          result.approvalRequired = false;
        }
      } else {
        result.approvalId = await effects.createApproval({
          userId: agent.user_id,
          agentId: agent.id,
          agentName: agent.name,
          action: input.action,
          requestHash: finalHash,
          redactedPayload: base.redactedData,
          reason: base.reason,
          expiresAt: new Date(now.getTime() + 15 * 60_000),
        });
      }
    }

    if (result.decision === "allow" && input.action === "send" && input.recipient) {
      await effects.recordRecipientAuthorization({
        userId: agent.user_id,
        agentId: agent.id,
        recipient: input.recipient,
        verified: !newRecipient || consumedApproval,
        now,
      });
    }

    result.activity = activityFor(result, agent.name, input.action);
    await effects.recordEvent({
      userId: agent.user_id,
      agentId: agent.id,
      agentName: agent.name,
      action: input.action,
      title: result.activity,
      detail: result.reason,
      status: result.decision === "allow" && result.findings.length > 0
        ? "redacted"
        : result.decision === "allow" ? "allowed" : result.decision === "block" ? "blocked" : "review",
      amount: input.amount,
      sensitiveTypes: result.findings.map((finding) => finding.label),
      metadata: {
        source: context.source,
        decision: result.decision,
        requestHash: finalHash,
        ...(result.approvalId ? { approvalId: result.approvalId } : {}),
      },
      source: context.source,
      requestId: context.requestId,
      approvalId: result.approvalId,
    });
    return result;
  } catch {
    // Fail closed if approval, recipient, or audit persistence cannot be verified.
    const blocked: GuardResult = {
      ...result,
      decision: "block",
      reason: "Blocked — AgentGuard could not verify a required security check.",
      approvalRequired: false,
      approvalId: undefined,
    };
    blocked.activity = activityFor(blocked, agent.name, input.action);
    return blocked;
  }
}
