import type { AgentRow, RuleRow, SettingsRow } from "@/lib/server/models";
import { defaultPrivacySettings } from "@/lib/server/defaults";

export const userId = "11111111-1111-4111-8111-111111111111";
export const agentId = "22222222-2222-4222-8222-222222222222";

export const agent: AgentRow = {
  id: agentId,
  user_id: userId,
  name: "Test MCP Agent",
  provider: "mcp",
  category: "Test agent",
  description: "Test fixture",
  status: "active",
  permissions: ["read", "send", "access", "purchase", "delete"],
  icon: "code",
  color: "green",
  key_prefix: "ag_live_test",
  last_active: null,
  spend: 0,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

export const settings: SettingsRow = {
  user_id: userId,
  global_kill_switch: false,
  privacy: { ...defaultPrivacySettings },
  monthly_spend_limit: 200,
  updated_at: new Date().toISOString(),
};

export const rules: RuleRow[] = [
  {
    id: "33333333-3333-4333-8333-333333333331",
    user_id: userId,
    title: "Spending limit",
    description: "Test limit",
    rule_type: "spend",
    enabled: true,
    value: "$20",
    config: { limit: 20 },
    icon: "wallet",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "33333333-3333-4333-8333-333333333332",
    user_id: userId,
    title: "New recipient approval",
    description: "Test approval",
    rule_type: "approval",
    enabled: true,
    value: null,
    config: {},
    icon: "message",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "33333333-3333-4333-8333-333333333333",
    user_id: userId,
    title: "Delete review",
    description: "Test deletion",
    rule_type: "delete",
    enabled: true,
    value: null,
    config: {},
    icon: "trash",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];
