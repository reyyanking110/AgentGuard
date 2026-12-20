import { requireServiceClient, requireUser } from "./auth";
import { defaultPrivacySettings, defaultRules } from "./defaults";
import { mapActivity, mapAgent, mapApproval, mapPrivacy, mapRule, type ActivityRow, type AgentRow, type ApprovalRow, type RuleRow, type SettingsRow } from "./models";
import type { DashboardSnapshot } from "@/lib/types";
import { toSessionUser } from "./auth";

export async function ensureUserDefaults(userId: string) {
  const service = requireServiceClient();
  const { data: existingSettings, error: settingsError } = await service
    .from("agentguard_user_settings")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (settingsError) throw new Error(settingsError.message);
  if (!existingSettings) {
    const { error } = await service.from("agentguard_user_settings").insert({
      user_id: userId,
      global_kill_switch: false,
      privacy: defaultPrivacySettings,
      monthly_spend_limit: 200,
    });
    if (error) throw new Error(error.message);
  }

  const { count, error: rulesError } = await service
    .from("agentguard_guard_rules")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  if (rulesError) throw new Error(rulesError.message);
  if (!count) {
    const { error } = await service.from("agentguard_guard_rules").insert(
      defaultRules.map((rule) => ({ ...rule, user_id: userId })),
    );
    if (error) throw new Error(error.message);
  }
}

export async function getDashboardSnapshot(): Promise<DashboardSnapshot> {
  const { user } = await requireUser();
  await ensureUserDefaults(user.id);
  // Reads use the user-scoped client so Postgres RLS is the second authorization boundary.
  const { supabase } = await requireUser();
  const [agentsResult, activitiesResult, rulesResult, settingsResult, approvalsResult] = await Promise.all([
    supabase.from("agentguard_agents").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
    supabase.from("agentguard_activity_events").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100),
    supabase.from("agentguard_guard_rules").select("*").eq("user_id", user.id).order("created_at", { ascending: true }),
    supabase.from("agentguard_user_settings").select("*").eq("user_id", user.id).maybeSingle(),
    supabase.from("agentguard_approval_requests").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(50),
  ]);
  const error = agentsResult.error || activitiesResult.error || rulesResult.error || settingsResult.error || approvalsResult.error;
  if (error) throw new Error(error.message);
  const settings = settingsResult.data as SettingsRow | null;
  return {
    user: toSessionUser(user),
    agents: ((agentsResult.data || []) as AgentRow[]).map(mapAgent),
    activities: ((activitiesResult.data || []) as ActivityRow[]).map(mapActivity),
    rules: ((rulesResult.data || []) as RuleRow[]).map(mapRule),
    privacy: mapPrivacy(settings?.privacy),
    globalKillSwitch: Boolean(settings?.global_kill_switch),
    monthlySpendLimit: Math.max(0, Number(settings?.monthly_spend_limit ?? 200) || 0),
    approvals: ((approvalsResult.data || []) as ApprovalRow[]).map(mapApproval),
  };
}
