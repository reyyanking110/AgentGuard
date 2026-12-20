import type { PrivacySettings } from "./types";

export type GuardDecision = "allow" | "block" | "review";
export type GuardAction = "read" | "send" | "delete" | "purchase" | "access";

export interface GuardRequest {
  agentName: string;
  agentStatus: string;
  action: GuardAction;
  amount?: number;
  recipient?: string;
  /** Derived by the server from recipient history, never trusted from a client. */
  requiresApproval?: boolean;
  data?: string;
  privacy?: PrivacySettings;
  allowedActions?: string[];
  globalKillSwitch?: boolean;
  monthlySpend?: number;
  monthlySpendLimit?: number;
}

export interface GuardRules {
  guardSpendingLimit: number;
  requireApproval: boolean;
  reviewDeletes: boolean;
}

export interface SensitiveFinding {
  type: "card" | "cnic" | "password" | "id";
  label: string;
  masked: string;
  enabled: boolean;
}

export interface GuardResult {
  decision: GuardDecision;
  reason: string;
  redactedData: string;
  findings: SensitiveFinding[];
  activity: string;
  approvalRequired?: boolean;
  approvalId?: string;
  requestHash?: string;
}

export const defaultPrivacy: PrivacySettings = {
  enabled: true,
  card: true,
  cnic: true,
  password: true,
  id: true,
};

/**
 * Redacts sensitive values before they can be returned to an agent or written to a log.
 * Findings contain masked values only; the original value is never included.
 */
export function redactSensitiveData(
  input: string,
  privacy: PrivacySettings = defaultPrivacy,
) {
  const findings: SensitiveFinding[] = [];
  if (!input || !privacy.enabled) return { redacted: input, findings };

  let output = input;

  if (privacy.cnic) {
    output = output.replace(/\b\d{5}-\d{7}-\d\b/g, (match) => {
      const masked = `CNIC •••••-•••••-${match.slice(-1)}`;
      findings.push({ type: "cnic", label: "CNIC / national ID", masked, enabled: true });
      return `•••••-•••••-${match.slice(-1)}`;
    });
  }

  if (privacy.card) {
    output = output.replace(/\b(?!\d{5}-\d{7}-\d\b)(?:\d[ -]?){13,19}\b/g, (match) => {
      const digits = match.replace(/\D/g, "");
      if (digits.length < 13 || digits.length > 19) return match;
      const masked = `Card •••• •••• •••• ${digits.slice(-4)}`;
      findings.push({ type: "card", label: "Payment card", masked, enabled: true });
      return `•••• •••• •••• ${digits.slice(-4)}`;
    });
  }

  if (privacy.password) {
    output = output.replace(
      /\b(password|passwd|pwd)\s*[:=]\s*(?:"[^"]*"|'[^']*'|[^\r\n]+)/gi,
      (_match, label: string) => {
        const masked = `${label}: [REDACTED]`;
        findings.push({ type: "password", label: "Password / credential", masked, enabled: true });
        return masked;
      },
    );
  }

  if (privacy.id) {
    output = output.replace(
      /\b(passport|driving licence|national id)\s*[:#-]?\s*[A-Z0-9-]{4,}/gi,
      (_match, label: string) => {
        const masked = `${label}: [ID MASKED]`;
        findings.push({ type: "id", label: "Identity document", masked, enabled: true });
        return masked;
      },
    );
  }

  return { redacted: output, findings };
}

/**
 * Pure policy evaluation. The server must populate every field from authenticated
 * database records; callers must not pass client-supplied status or rule values.
 */
export function evaluateGuardrail(
  request: GuardRequest,
  rules: GuardRules,
): GuardResult {
  const { redacted, findings } = redactSensitiveData(request.data || "", request.privacy);
  let decision: GuardDecision = "allow";
  let reason = "Allowed — this action matches your current rules.";

  if (request.globalKillSwitch) {
    decision = "block";
    reason = "Blocked — the global AgentGuard kill switch is active.";
  } else if (request.agentStatus !== "active") {
    decision = "block";
    reason = `${request.agentName} access is ${request.agentStatus}. AgentGuard blocked the request.`;
  } else if (
    request.allowedActions &&
    !request.allowedActions.includes("*") &&
    !request.allowedActions.includes(request.action)
  ) {
    decision = "block";
    reason = `Blocked — ${request.agentName} does not have the “${request.action}” permission.`;
  } else if (
    request.action === "purchase" &&
    (typeof request.amount !== "number" || !Number.isFinite(request.amount) || request.amount < 0)
  ) {
    decision = "block";
    reason = "Blocked — a valid purchase amount is required.";
  } else if (
    request.action === "purchase" &&
    typeof request.amount === "number" &&
    typeof request.monthlySpend === "number" &&
    typeof request.monthlySpendLimit === "number" &&
    request.monthlySpend + request.amount > request.monthlySpendLimit
  ) {
    decision = "block";
    reason = `Blocked — this purchase would exceed your monthly authorized-purchase budget of $${request.monthlySpendLimit.toFixed(2)}.`;
  } else if (
    request.action === "purchase" &&
    typeof request.amount === "number" &&
    request.amount > rules.guardSpendingLimit
  ) {
    decision = "block";
    reason = `Blocked — $${request.amount.toFixed(2)} exceeds your $${rules.guardSpendingLimit.toFixed(2)} per-action limit.`;
  } else if (
    request.action === "send" &&
    rules.requireApproval &&
    request.requiresApproval
  ) {
    decision = "review";
    reason = "Review needed — this message is going to a new recipient.";
  } else if (request.action === "delete" && rules.reviewDeletes) {
    decision = "review";
    reason = "Review needed — deletion actions always require your approval.";
  }

  const actionLabels: Record<GuardAction, { allow: string; block: string }> = {
    read: { allow: "read", block: "reading" },
    send: { allow: "send", block: "sending" },
    delete: { allow: "delete", block: "deleting" },
    purchase: { allow: "make a purchase with", block: "making a purchase with" },
    access: { allow: "access", block: "accessing" },
  };
  const actionLabel = actionLabels[request.action];
  const activity = decision === "allow"
    ? `${request.agentName} was allowed to ${actionLabel.allow} your data.`
    : decision === "block"
      ? `${request.agentName} was blocked from ${actionLabel.block} your data.`
      : `${request.agentName} asked for approval to ${actionLabel.allow} your data.`;

  return {
    decision,
    reason,
    redactedData: redacted,
    findings,
    activity,
    approvalRequired: decision === "review",
  };
}
