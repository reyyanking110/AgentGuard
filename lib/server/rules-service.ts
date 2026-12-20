import type { SupabaseClient } from "@supabase/supabase-js";
import { HttpError, requireServiceClient, requireUser } from "./auth";
import { recordSecurityEvent } from "./events";
import { mapPrivacy, mapRule, type RuleRow, type SettingsRow } from "./models";
import type { GuardRule, PrivacySettings } from "@/lib/types";

export interface RuleInput {
  title: string;
  description?: string;
  type: GuardRule["type"];
  value?: string;
  config?: Record<string, unknown>;
}

const icons: Record<GuardRule["type"], GuardRule["icon"]> = {
  spend: "wallet",
  approval: "message",
  privacy: "privacy",
  delete: "trash",
};

async function ownedRule(userId: string, ruleId: string) {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("agentguard_guard_rules").select("*")
    .eq("id", ruleId).eq("user_id", userId).maybeSingle();
  if (error) throw new HttpError(500, "DATABASE_ERROR", "Rule lookup failed.");
  if (!data) throw new HttpError(404, "RULE_NOT_FOUND", "Rule not found.");
  return data as RuleRow;
}

function ruleConfig(input: RuleInput) {
  if (input.type !== "spend") return {};
  const raw = input.config?.limit ?? input.value?.replace(/[^0-9.]/g, "");
  const limit = Number(raw);
  // Only the numeric limit is persisted. Arbitrary browser config is not a
  // trusted policy channel and must not become a place for secrets.
  return { limit: Number.isFinite(limit) && limit >= 0 ? limit : 0 };
}

async function syncPrivacyRule(service: SupabaseClient, userId: string, enabled: boolean) {
  const { data, error } = await service.from("agentguard_user_settings").select("*")
    .eq("user_id", userId).maybeSingle();
  if (error) throw new HttpError(500, "DATABASE_ERROR", "Privacy settings could not be read.");
  const current = data as SettingsRow | null;
  const { error: saveError } = await service.from("agentguard_user_settings").upsert({
    user_id: userId,
    global_kill_switch: current?.global_kill_switch ?? false,
    privacy: { ...mapPrivacy(current?.privacy), enabled },
    monthly_spend_limit: current?.monthly_spend_limit ?? 200,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (saveError) throw new HttpError(500, "DATABASE_ERROR", "Privacy settings could not be saved.");
}

export async function createRule(input: RuleInput) {
  const { user } = await requireUser();
  const service = requireServiceClient();
  const { data, error } = await service.from("agentguard_guard_rules").insert({
    user_id: user.id,
    title: input.title,
    description: input.description || "",
    rule_type: input.type,
    enabled: true,
    value: input.value || null,
    config: ruleConfig(input),
    icon: icons[input.type],
  }).select("*").single();
  if (error || !data) throw new HttpError(500, "DATABASE_ERROR", "Rule could not be created.");
  const rule = data as RuleRow;
  if (rule.rule_type === "privacy") {
    try {
      await syncPrivacyRule(service, user.id, rule.enabled);
    } catch (error) {
      await service.from("agentguard_guard_rules").delete().eq("id", rule.id).eq("user_id", user.id);
      throw error;
    }
  }
  await recordSecurityEvent({
    userId: user.id,
    agentName: "AgentGuard",
    action: "rule",
    title: "Protection rule created",
    detail: rule.title,
    status: "allowed",
    metadata: { ruleType: rule.rule_type },
    source: "dashboard",
  });
  return mapRule(rule);
}

export async function updateRule(ruleId: string, patch: { enabled?: boolean; title?: string; description?: string; value?: string }) {
  const { user } = await requireUser();
  const existing = await ownedRule(user.id, ruleId);
  const service = requireServiceClient();
  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.enabled !== undefined) updates.enabled = patch.enabled;
  if (patch.title) updates.title = patch.title.trim();
  if (patch.description !== undefined) updates.description = patch.description.trim();
  if (patch.value !== undefined) {
    updates.value = patch.value.trim();
    if (existing.rule_type === "spend") updates.config = ruleConfig({ ...existing, type: "spend", value: patch.value, config: undefined });
  }
  const { data, error } = await service.from("agentguard_guard_rules").update(updates)
    .eq("id", ruleId).eq("user_id", user.id).select("*").single();
  if (error || !data) throw new HttpError(500, "DATABASE_ERROR", "Rule could not be updated.");
  const rule = data as RuleRow;
  if (rule.rule_type === "privacy") {
    await syncPrivacyRule(service, user.id, rule.enabled);
  }
  await recordSecurityEvent({
    userId: user.id,
    agentName: "AgentGuard",
    action: "rule",
    title: `Protection rule ${rule.enabled ? "enabled" : "disabled"}`,
    detail: rule.title,
    status: "allowed",
    metadata: { ruleType: rule.rule_type, enabled: String(rule.enabled) },
    source: "dashboard",
  });
  return mapRule(rule);
}

export async function updatePrivacy(privacy: PrivacySettings) {
  const { user } = await requireUser();
  const service = requireServiceClient();
  const { data: existing, error: readError } = await service.from("agentguard_user_settings").select("*")
    .eq("user_id", user.id).maybeSingle();
  if (readError) throw new HttpError(500, "DATABASE_ERROR", "Privacy settings could not be read.");
  const current = existing as SettingsRow | null;
  const { error } = await service.from("agentguard_user_settings").upsert({
    user_id: user.id,
    global_kill_switch: current?.global_kill_switch || false,
    privacy,
    monthly_spend_limit: current?.monthly_spend_limit ?? 200,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (error) throw new HttpError(500, "DATABASE_ERROR", "Privacy settings could not be saved.");
  await recordSecurityEvent({
    userId: user.id,
    agentName: "AgentGuard",
    action: "rule",
    title: "Privacy masking settings updated",
    detail: `Masking ${privacy.enabled ? "enabled" : "disabled"}.`,
    status: "allowed",
    source: "dashboard",
  });
  return privacy;
}

export async function setGlobalKillSwitch(enabled: boolean) {
  const { user } = await requireUser();
  const service = requireServiceClient();
  const { data: existing, error: readError } = await service.from("agentguard_user_settings").select("*")
    .eq("user_id", user.id).maybeSingle();
  if (readError) throw new HttpError(500, "DATABASE_ERROR", "Settings could not be read.");
  const current = existing as SettingsRow | null;
  const { error } = await service.from("agentguard_user_settings").upsert({
    user_id: user.id,
    global_kill_switch: enabled,
    privacy: current?.privacy || { enabled: true, card: true, cnic: true, password: true, id: true },
    monthly_spend_limit: current?.monthly_spend_limit ?? 200,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (error) throw new HttpError(500, "DATABASE_ERROR", "Kill switch could not be updated.");
  await recordSecurityEvent({
    userId: user.id,
    agentName: "AgentGuard",
    action: "rule",
    title: `Global kill switch ${enabled ? "enabled" : "disabled"}`,
    detail: enabled ? "Gateway requests rejected immediately; agent status records were not changed." : "Gateway requests evaluated against normal rules again.",
    status: enabled ? "blocked" : "allowed",
    source: "dashboard",
  });
  return { globalKillSwitch: enabled };
}
