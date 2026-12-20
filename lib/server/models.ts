import type { Agent, ActivityEvent, ApprovalRequest, GuardRule, PrivacySettings } from "@/lib/types";
import { defaultPrivacySettings } from "./defaults";

export interface AgentRow {
  id: string;
  user_id: string;
  name: string;
  provider: "mcp" | "google" | "custom";
  category: string;
  description: string;
  status: Agent["status"];
  permissions: unknown;
  icon: Agent["icon"];
  color: Agent["color"];
  key_prefix: string;
  last_active: string | null;
  spend: number | string;
  created_at: string;
  updated_at: string;
}

export interface RuleRow {
  id: string;
  user_id: string;
  title: string;
  description: string;
  rule_type: GuardRule["type"];
  enabled: boolean;
  value: string | null;
  config: Record<string, unknown>;
  icon: GuardRule["icon"];
  created_at: string;
  updated_at: string;
}

export interface SettingsRow {
  user_id: string;
  global_kill_switch: boolean;
  privacy: Partial<PrivacySettings>;
  monthly_spend_limit: number | string;
  updated_at: string;
}

export interface ActivityRow {
  id: string;
  user_id: string;
  agent_id: string | null;
  agent_name: string;
  action: ActivityEvent["action"];
  title: string;
  detail: string;
  status: ActivityEvent["status"];
  amount: number | string | null;
  sensitive_types: unknown;
  metadata: Record<string, unknown>;
  source: string;
  request_id: string | null;
  approval_id: string | null;
  created_at: string;
}

export interface ApprovalRow {
  id: string;
  user_id: string;
  agent_id: string | null;
  agent_name: string;
  action: string;
  request_hash: string;
  redacted_payload: string;
  reason: string;
  status: ApprovalRequest["status"];
  created_by: string;
  decided_by: string | null;
  created_at: string;
  expires_at: string;
  decided_at: string | null;
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function relativeTime(value: string | null) {
  if (!value) return "Never";
  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.max(0, Math.floor(diff / 60_000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? "" : "s"} ago`;
  return `${Math.floor(hours / 24)} days ago`;
}

export function mapAgent(row: AgentRow): Agent {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    description: row.description,
    icon: row.icon,
    color: row.color,
    status: row.status,
    provider: row.provider,
    permissions: stringArray(row.permissions),
    lastActive: relativeTime(row.last_active),
    spend: Number(row.spend) || 0,
    keyPrefix: row.key_prefix || "",
  };
}

export function mapRule(row: RuleRow): GuardRule {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    type: row.rule_type,
    enabled: row.enabled,
    value: row.value || undefined,
    icon: row.icon,
    config: row.config || {},
  };
}

export function mapPrivacy(value: Partial<PrivacySettings> | null | undefined): PrivacySettings {
  return { ...defaultPrivacySettings, ...(value || {}) };
}

export function mapActivity(row: ActivityRow): ActivityEvent {
  const created = new Date(row.created_at);
  const now = new Date();
  const isToday = created.toDateString() === now.toDateString();
  return {
    id: row.id,
    agentId: row.agent_id,
    agentName: row.agent_name,
    action: row.action,
    title: row.title,
    detail: row.detail,
    time: created.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
    date: isToday ? "Today" : created.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    status: row.status,
    amount: row.amount === null ? undefined : Number(row.amount),
    sensitiveTypes: stringArray(row.sensitive_types),
    metadata: Object.fromEntries(Object.entries(row.metadata || {}).map(([key, value]) => [key, String(value)])),
    createdAt: row.created_at,
    source: row.source,
    approvalId: row.approval_id || undefined,
  };
}

export function mapApproval(row: ApprovalRow): ApprovalRequest {
  return {
    id: row.id,
    agentId: row.agent_id,
    agentName: row.agent_name,
    action: row.action,
    reason: row.reason,
    status: row.status,
    redactedPayload: row.redacted_payload,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    decidedAt: row.decided_at,
  };
}
