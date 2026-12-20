export type AgentStatus = "active" | "paused" | "revoked" | "pending";
export type AgentProvider = "mcp" | "google" | "custom";
export type PageId = "overview" | "agents" | "activity" | "rules" | "privacy" | "gateway" | "approvals" | "plans";

export interface Agent {
  id: string;
  name: string;
  category: string;
  description: string;
  icon: "mail" | "plane" | "calendar" | "file" | "sparkles" | "code" | "zap";
  color: "violet" | "amber" | "blue" | "purple" | "green" | "slate";
  status: AgentStatus;
  provider?: AgentProvider;
  permissions: string[];
  lastActive: string;
  spend: number;
  /** Prefix only. Plaintext virtual keys are never persisted or included in snapshots. */
  keyPrefix: string;
}

export interface ActivityEvent {
  id: string;
  agentId: string | null;
  agentName: string;
  action: "read" | "send" | "delete" | "purchase" | "access" | "rule";
  title: string;
  detail: string;
  time: string;
  date: string;
  status: "allowed" | "blocked" | "review" | "redacted";
  amount?: number;
  sensitiveTypes?: string[];
  metadata?: Record<string, string>;
  createdAt?: string;
  source?: string;
  approvalId?: string;
}

export interface GuardRule {
  id: string;
  title: string;
  description: string;
  type: "spend" | "approval" | "privacy" | "delete";
  enabled: boolean;
  value?: string;
  icon: "wallet" | "message" | "privacy" | "trash";
  config?: Record<string, unknown>;
}

export interface PrivacySettings {
  enabled: boolean;
  card: boolean;
  cnic: boolean;
  password: boolean;
  id: boolean;
}

export interface ApprovalRequest {
  id: string;
  agentId: string | null;
  agentName: string;
  action: string;
  reason: string;
  status: "pending" | "approved" | "rejected" | "expired" | "used";
  redactedPayload: string;
  createdAt: string;
  expiresAt: string;
  decidedAt?: string | null;
}

export interface SessionUser {
  id: string;
  email: string;
  name: string;
}

export interface DashboardSnapshot {
  user: SessionUser;
  agents: Agent[];
  activities: ActivityEvent[];
  rules: GuardRule[];
  privacy: PrivacySettings;
  globalKillSwitch: boolean;
  monthlySpendLimit: number;
  approvals: ApprovalRequest[];
}

/** @deprecated Demo persistence type retained only for old test fixtures. */
export interface PersistedState {
  agents: Agent[];
  activities: ActivityEvent[];
  rules: GuardRule[];
  privacy: PrivacySettings;
}
