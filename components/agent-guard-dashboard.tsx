"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Bot,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleDot,
  Copy,
  CreditCard,
  Download,
  FileText,
  Filter,
  Globe2,
  KeyRound,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  MoreHorizontal,
  Power,
  Plus,
  Search,
  Send,
  Settings2,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  TrendingUp,
  UserRound,
  WalletCards,
  Waypoints,
  X,
  Zap,
} from "lucide-react";
import ActivityRow from "./activity-row";
import AuthScreen from "./auth-screen";
import RequestChart from "./charts";
import { AgentGlyph, AgentStatusBadge, CheckMark, Logo, Modal, Toast, Toggle, cn } from "./ui";
import { sampleRedactionPayload } from "@/lib/data";
import type { GuardResult, GuardRequest } from "@/lib/guard";
import type { Agent, ActivityEvent, ApprovalRequest, DashboardSnapshot, GuardRule, PageId, PrivacySettings, SessionUser } from "@/lib/types";

const SAMPLE_PAYLOAD = sampleRedactionPayload;

const connectOptions: Array<{
  id: string;
  name: string;
  description: string;
  icon: Agent["icon"];
  color: Agent["color"];
}> = [
  { id: "google", name: "Google Workspace", description: "Gmail, Calendar & Drive OAuth", icon: "mail", color: "blue" },
  { id: "mcp", name: "MCP Agent", description: "Register an AgentGuard-compatible agent", icon: "code", color: "green" },
];

const navItems: Array<{ id: PageId; label: string; icon: typeof LayoutDashboard }> = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "agents", label: "AI agents", icon: Bot },
  { id: "activity", label: "Activity log", icon: Activity },
  { id: "rules", label: "Rules & limits", icon: SlidersHorizontal },
  { id: "privacy", label: "Privacy masking", icon: LockKeyhole },
  { id: "gateway", label: "Gateway", icon: Waypoints },
  { id: "approvals", label: "Approvals", icon: MessageSquare },
  { id: "plans", label: "Plans & billing", icon: CreditCard },
];

const pageMeta: Record<PageId, { title: string; description: string }> = {
  overview: { title: "Overview", description: "Your AI activity at a glance" },
  agents: { title: "AI agents", description: "Manage every connected agent" },
  activity: { title: "Activity log", description: "A plain-English timeline of every action" },
  rules: { title: "Rules & limits", description: "Set boundaries before an action happens" },
  privacy: { title: "Privacy masking", description: "Keep sensitive details out of agent hands" },
  gateway: { title: "MCP gateway", description: "Authorize and inspect MCP requests" },
  approvals: { title: "Approvals", description: "Review actions that need your approval" },
  plans: { title: "Plans & billing", description: "Choose the control that fits your needs" },
};

const plans = [
  {
    name: "Free",
    price: "$0",
    period: "forever",
    description: "A safe starting point for personal AI.",
    features: ["2 connected AI agents", "7 days of activity log", "Basic spending limit", "Sensitive data masking"],
    cta: "Preview Free",
    current: false,
  },
  {
    name: "Pro",
    price: "$12",
    period: "/ month",
    description: "Real-time control for your everyday AI.",
    features: ["Unlimited AI agents", "Full activity history", "Email & WhatsApp alerts", "Custom spending limits", "Priority support"],
    cta: "Preview Pro",
    current: false,
  },
  {
    name: "Team / Business",
    price: "$49",
    period: "/ month",
    description: "Visibility across your whole team.",
    features: ["Everything in Pro", "Team workspaces", "Employee AI controls", "Centralized audit logs", "Admin permissions"],
    cta: "Choose Team",
    current: false,
  },
];

function PageHeader({ title, description, children }: { title: string; description: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.045em] text-ink sm:text-[28px]">{title}</h1>
        <p className="mt-1.5 text-sm text-slate-500">{description}</p>
      </div>
      {children && <div className="flex shrink-0 flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

function StatCard({ label, value, note, icon, tone }: { label: string; value: string; note: string; icon: ReactNode; tone: string }) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <div className={cn("flex h-9 w-9 items-center justify-center rounded-xl", tone)}>{icon}</div>
      </div>
      <p className="mt-1 text-[28px] font-bold leading-none tracking-[-0.05em] text-ink">{value}</p>
      <p className="mt-3 flex items-center gap-1 text-[11px] font-medium text-slate-400">
        <TrendingUp size={12} className="text-guard-600" />
        {note}
      </p>
    </div>
  );
}

function RuleGlyph({ rule }: { rule: GuardRule }) {
  const Icon = rule.icon === "wallet" ? WalletCards : rule.icon === "message" ? MessageSquare : rule.icon === "privacy" ? ShieldCheck : Trash2;
  const tones = {
    wallet: "bg-amber-50 text-amber-700",
    message: "bg-sky-50 text-sky-700",
    privacy: "bg-violet-50 text-violet-700",
    trash: "bg-rose-50 text-rose-700",
  };
  return <div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", tones[rule.icon])}><Icon size={20} /></div>;
}

function AgentCard({ agent, onManage, onToggle }: { agent: Agent; onManage: () => void; onToggle: () => void }) {
  return (
    <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card transition hover:-translate-y-0.5 hover:border-slate-300">
      <div className="flex items-start justify-between gap-3">
        <AgentGlyph agent={agent} size="lg" />
        <AgentStatusBadge status={agent.status} />
      </div>
      <h3 className="mt-4 text-base font-bold tracking-[-0.02em] text-ink">{agent.name}</h3>
      <p className="mt-0.5 text-xs font-medium text-slate-400">{agent.category}</p>
      <p className="mt-3 min-h-10 text-sm leading-5 text-slate-500">{agent.description}</p>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {agent.permissions.slice(0, 2).map((permission) => (
          <span key={permission} className="rounded-md bg-slate-100 px-2 py-1 text-[10px] font-medium text-slate-600">{permission}</span>
        ))}
        {agent.permissions.length > 2 && <span className="rounded-md bg-slate-100 px-2 py-1 text-[10px] font-medium text-slate-500">+{agent.permissions.length - 2}</span>}
      </div>
      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
        <div>
          <p className="text-[10px] text-slate-400">Last active</p>
          <p className="mt-0.5 text-xs font-medium text-slate-600">{agent.lastActive}</p>
        </div>
        <button type="button" onClick={onManage} className="text-xs font-semibold text-guard-700 transition hover:text-guard-900">Manage</button>
      </div>
      <button
        type="button"
        onClick={onToggle}
        className={cn(
          "mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition",
          agent.status === "active" ? "border-slate-200 text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700" : "border-guard-200 bg-guard-50 text-guard-800 hover:bg-guard-100",
        )}
      >
        <Power size={14} />
        {agent.status === "active" ? "Pause access" : agent.status === "paused" ? "Resume access" : agent.status === "pending" ? "Complete setup" : "Reconnect agent"}
      </button>
    </div>
  );
}

function isCurrentMonth(value?: string) {
  if (!value) return false;
  const date = new Date(value);
  const now = new Date();
  return date.getUTCFullYear() === now.getUTCFullYear() && date.getUTCMonth() === now.getUTCMonth();
}

async function apiRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
    cache: "no-store",
  });
  const data = await response.json().catch(() => ({})) as { error?: string; reason?: string };
  if (!response.ok) {
    const failure = new Error(data.error || data.reason || "The request could not be completed.") as Error & { status?: number };
    failure.status = response.status;
    throw failure;
  }
  return data as T;
}

export default function AgentGuardDashboard() {
  const [page, setPage] = useState<PageId>("overview");
  const [agents, setAgents] = useState<Agent[]>([]);
  const [activities, setActivities] = useState<ActivityEvent[]>([]);
  const [rules, setRules] = useState<GuardRule[]>([]);
  const [privacy, setPrivacy] = useState<PrivacySettings>({ enabled: true, card: true, cnic: true, password: true, id: true });
  const [user, setUser] = useState<SessionUser | null>(null);
  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [globalKillSwitch, setGlobalKillSwitch] = useState(false);
  const [monthlyLimit, setMonthlyLimit] = useState(200);
  const [authState, setAuthState] = useState<"loading" | "unauthenticated" | "ready" | "configuration_error" | "error">("loading");
  const [authError, setAuthError] = useState("");
  const [oneTimeKey, setOneTimeKey] = useState<{ key: string; name: string } | null>(null);
  const [mobileNav, setMobileNav] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const [connectChoice, setConnectChoice] = useState("mcp");
  const [connectName, setConnectName] = useState("");
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [ruleOpen, setRuleOpen] = useState(false);
  const [newRule, setNewRule] = useState<{ title: string; description: string; type: GuardRule["type"]; value: string }>({ title: "", description: "", type: "approval", value: "" });
  const [toast, setToast] = useState<string | null>(null);
  const [activityFilter, setActivityFilter] = useState("all");
  const [activitySearch, setActivitySearch] = useState("");
  const [expandedEvent, setExpandedEvent] = useState<string | null>(null);
  const [privacyDraft, setPrivacyDraft] = useState(SAMPLE_PAYLOAD);
  const [masking, setMasking] = useState<{ redacted: string; findings: GuardResult["findings"] }>({ redacted: "", findings: [] });
  const [maskingLoading, setMaskingLoading] = useState(false);
  const [maskingError, setMaskingError] = useState("");
  const [gatewayResult, setGatewayResult] = useState<GuardResult | null>(null);
  const [gatewayLoading, setGatewayLoading] = useState(false);
  const [gatewayForm, setGatewayForm] = useState<{
    agentId: string;
    action: GuardRequest["action"];
    amount: string;
    recipient: string;
    data: string;
  }>({ agentId: "", action: "read", amount: "", recipient: "", data: SAMPLE_PAYLOAD });

  const closeToast = useCallback(() => setToast(null), []);
  const notify = (message: string) => setToast(message);
  const selectedAgent = agents.find((agent) => agent.id === selectedAgentId) || null;
  const userInitials = user?.name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "AG";
  const activeAgents = agents.filter((agent) => agent.status === "active").length;
  const integrationCount = new Set(agents.map((agent) => agent.category)).size;
  const blockedCount = activities.filter((event) => event.status === "blocked").length;
  const requestCount = activities.length;
  const monthlySpend = activities
    .filter((event) => event.action === "purchase" && (event.status === "allowed" || event.status === "redacted") && typeof event.amount === "number" && isCurrentMonth(event.createdAt) && event.source !== "gateway_test")
    .reduce((total, event) => total + (event.amount || 0), 0);
  const budgetPercentage = monthlyLimit > 0 ? Math.min(100, Math.max(0, (monthlySpend / monthlyLimit) * 100)) : 100;
  const budgetRemaining = Math.max(0, monthlyLimit - monthlySpend);

  const refreshDashboard = useCallback(async () => {
    try {
      const data = await apiRequest<DashboardSnapshot>("/api/bootstrap");
      setAgents(data.agents);
      setActivities(data.activities);
      setRules(data.rules);
      setPrivacy(data.privacy);
      setUser(data.user);
      setApprovals(data.approvals);
      setGlobalKillSwitch(data.globalKillSwitch);
      setMonthlyLimit(data.monthlySpendLimit);
      setAuthState("ready");
      setAuthError("");
    } catch (error) {
      const status = (error as Error & { status?: number }).status;
      if (status === 401) {
        setAuthState("unauthenticated");
      } else if (status === 503) {
        setAuthState("configuration_error");
      } else {
        setAuthError(error instanceof Error ? error.message : "The workspace could not be loaded.");
        setAuthState("error");
      }
    }
  }, []);

  useEffect(() => {
    void refreshDashboard();
  }, [refreshDashboard]);

  useEffect(() => {
    let cancelled = false;
    setMaskingLoading(true);
    setMaskingError("");
    const timer = setTimeout(() => {
      void apiRequest<{ redacted: string; findings: GuardResult["findings"] }>("/api/redact", {
        method: "POST",
        body: JSON.stringify({ data: privacyDraft }),
      }).then((result) => {
        if (!cancelled) setMasking(result);
      }).catch((error) => {
        if (!cancelled) {
          setMasking({ redacted: "", findings: [] });
          setMaskingError(error instanceof Error ? error.message : "Redaction is unavailable.");
        }
      }).finally(() => {
        if (!cancelled) setMaskingLoading(false);
      });
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [privacyDraft, privacy]);

  const runMutation = async (operation: () => Promise<void>) => {
    try {
      await operation();
    } catch (error) {
      const status = (error as Error & { status?: number }).status;
      if (status === 401) setAuthState("unauthenticated");
      notify(error instanceof Error ? error.message : "The change could not be saved.");
    }
  };

  const openConnect = () => {
    setConnectChoice("mcp");
    setConnectName("");
    setConnectOpen(true);
  };

  const toggleAgent = async (id: string) => {
    const agent = agents.find((item) => item.id === id);
    if (!agent) return;
    if (agent.status === "pending" && agent.provider === "google") {
      window.location.assign(`/api/integrations/google/start?agentId=${agent.id}`);
      return;
    }
    if (agent.status === "revoked") {
      notify("Revoked agents cannot be resumed. Register a new agent to reconnect.");
      return;
    }
    const nextStatus = agent.status === "active" ? "paused" : "active";
    await runMutation(async () => {
      await apiRequest<{ agent: Agent }>(`/api/agents/${id}`, { method: "PATCH", body: JSON.stringify({ status: nextStatus }) });
      await refreshDashboard();
      notify(nextStatus === "paused" ? `${agent.name} is paused. Its data access is stopped.` : `${agent.name} is active again.`);
    });
  };

  const revokeAgent = async (id: string) => {
    await runMutation(async () => {
      await apiRequest<{ agent: Agent }>(`/api/agents/${id}`, { method: "PATCH", body: JSON.stringify({ status: "revoked" }) });
      setSelectedAgentId(null);
      await refreshDashboard();
      notify("Agent access has been revoked and its virtual keys were disabled.");
    });
  };

  const globalKillSwitchToggle = async () => {
    const next = !globalKillSwitch;
    await runMutation(async () => {
      await apiRequest("/api/kill-switch", { method: "POST", body: JSON.stringify({ enabled: next }) });
      await refreshDashboard();
      notify(next ? "Global kill switch enabled. Gateway requests are being rejected." : "Global kill switch disabled. Normal rules are active.");
    });
  };

  const handleConnect = async (event: FormEvent) => {
    event.preventDefault();
    const option = connectOptions.find((item) => item.id === connectChoice) || connectOptions[0];
    const name = connectName.trim() || option.name;
    await runMutation(async () => {
      const data = await apiRequest<{ agent: Agent; virtualKey?: string; oauthUrl?: string }>("/api/agents", {
        method: "POST",
        body: JSON.stringify({ name, provider: option.id === "google" ? "google" : "mcp", permissions: ["read", "send", "access"] }),
      });
      await refreshDashboard();
      setConnectOpen(false);
      if (data.oauthUrl) {
        notify("Google setup started. The agent remains pending until OAuth succeeds.");
        window.location.assign(data.oauthUrl);
        return;
      }
      if (data.virtualKey) setOneTimeKey({ key: data.virtualKey, name: data.agent.name });
      notify(`${name} was registered. Its gateway key was created on the server.`);
    });
  };

  const toggleRule = async (id: string) => {
    const rule = rules.find((item) => item.id === id);
    if (!rule) return;
    const next = !rule.enabled;
    await runMutation(async () => {
      await apiRequest<{ rule: GuardRule }>(`/api/rules/${id}`, { method: "PATCH", body: JSON.stringify({ enabled: next }) });
      await refreshDashboard();
      notify(`${rule.title} ${next ? "enabled" : "disabled"}.`);
    });
  };

  const updatePrivacySetting = async (patch: Partial<PrivacySettings>) => {
    const next = { ...privacy, ...patch };
    await runMutation(async () => {
      await apiRequest<{ privacy: PrivacySettings }>("/api/privacy", { method: "PATCH", body: JSON.stringify(next) });
      await refreshDashboard();
      notify("Privacy settings saved to your workspace.");
    });
  };

  const handleAddRule = async (event: FormEvent) => {
    event.preventDefault();
    if (!newRule.title.trim()) return;
    await runMutation(async () => {
      await apiRequest<{ rule: GuardRule }>("/api/rules", {
        method: "POST",
        body: JSON.stringify({
          title: newRule.title.trim(),
          description: newRule.description.trim(),
          type: newRule.type,
          value: newRule.value.trim(),
          config: newRule.type === "spend" ? { limit: Number(newRule.value.replace(/[^0-9.]/g, "")) || 20 } : {},
        }),
      });
      await refreshDashboard();
      setRuleOpen(false);
      setNewRule({ title: "", description: "", type: "approval", value: "" });
      notify("Your new rule is now active.");
    });
  };

  const copyText = async (text: string, label = "Copied to clipboard") => {
    try {
      await navigator.clipboard.writeText(text);
      notify(label);
    } catch {
      notify("Clipboard access is unavailable in this browser.");
    }
  };

  const exportActivities = () => {
    const rows = [["Time", "Agent", "Action", "Status", "Details"], ...activities.map((event) => [event.date + " " + event.time, event.agentName, event.action, event.status, event.title])];
    const csv = rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "agentguard-activity.csv";
    link.click();
    URL.revokeObjectURL(url);
    notify("Activity log exported as CSV.");
  };

  const filteredActivities = useMemo(() => activities.filter((event) => {
    const matchesSearch = `${event.title} ${event.agentName} ${event.detail}`.toLowerCase().includes(activitySearch.toLowerCase());
    const matchesFilter = activityFilter === "all" ||
      (activityFilter === "read" && event.action === "read") ||
      (activityFilter === "send" && event.action === "send") ||
      (activityFilter === "blocked" && event.status === "blocked") ||
      (activityFilter === "payment" && event.action === "purchase");
    return matchesSearch && matchesFilter;
  }), [activities, activityFilter, activitySearch]);

  const runGatewayTest = async (event: FormEvent) => {
    event.preventDefault();
    if (!gatewayForm.agentId) {
      notify("Register an agent before running a gateway test.");
      return;
    }
    setGatewayLoading(true);
    try {
      const result = await apiRequest<GuardResult>("/api/guard", {
        method: "POST",
        body: JSON.stringify({
          agentId: gatewayForm.agentId,
          action: gatewayForm.action,
          amount: gatewayForm.action === "purchase" && gatewayForm.amount ? Number(gatewayForm.amount) : undefined,
          recipient: gatewayForm.action === "send" ? gatewayForm.recipient : undefined,
          data: gatewayForm.data,
        }),
      });
      setGatewayResult(result);
      await refreshDashboard();
      notify(result.decision === "allow" ? "Request allowed by AgentGuard." : result.decision === "block" ? "Request blocked by AgentGuard." : "Approval request created.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "The gateway test could not be completed.");
    } finally {
      setGatewayLoading(false);
    }
  };

  const decideApproval = async (id: string, decision: "approved" | "rejected") => {
    await runMutation(async () => {
      await apiRequest(`/api/approvals/${id}`, { method: "PATCH", body: JSON.stringify({ decision }) });
      await refreshDashboard();
      notify(`Approval ${decision}.`);
    });
  };

  const rotateSelectedAgentKey = async () => {
    if (!selectedAgent) return;
    await runMutation(async () => {
      const data = await apiRequest<{ agent: Agent; virtualKey: string }>(`/api/agents/${selectedAgent.id}/key`, { method: "POST" });
      setOneTimeKey({ key: data.virtualKey, name: data.agent.name });
      await refreshDashboard();
      notify("A new virtual key was created. Previous keys were revoked.");
    });
  };

  const signOut = async () => {
    await runMutation(async () => {
      await apiRequest("/api/auth", { method: "POST", body: JSON.stringify({ action: "sign-out" }) });
      setAgents([]);
      setActivities([]);
      setRules([]);
      setApprovals([]);
      setUser(null);
      setAuthState("unauthenticated");
    });
  };

  const goTo = (nextPage: PageId) => {
    setPage(nextPage);
    setMobileNav(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const renderOverview = () => (
    <>
      <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-guard-700">
            <span className="h-1.5 w-1.5 rounded-full bg-guard-500" />
            Personal workspace
          </div>
          <h1 className="text-[28px] font-bold tracking-[-0.05em] text-ink sm:text-[32px]">Good morning, {user?.name.split(" ")[0] || "there"}.</h1>
          <p className="mt-2 text-sm text-slate-500">Your AI, under control. Here’s what’s happening today.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className={cn("inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-semibold", globalKillSwitch ? "border-rose-200 bg-rose-50 text-rose-700" : "border-guard-200 bg-guard-50 text-guard-800")}>
            <span className={cn("relative flex h-2 w-2", globalKillSwitch && "opacity-60")}><span className={cn("absolute inline-flex h-full w-full rounded-full", globalKillSwitch ? "bg-rose-400" : "animate-ping bg-guard-400 opacity-60")} /><span className={cn("relative inline-flex h-2 w-2 rounded-full", globalKillSwitch ? "bg-rose-500" : "bg-guard-500")} /></span>
            {globalKillSwitch ? "Gateway blocked" : "Gateway ready"}
          </div>
          <button type="button" onClick={globalKillSwitchToggle} className={cn("inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold shadow-sm transition", globalKillSwitch ? "border-rose-200 bg-rose-50 text-rose-700" : "border-slate-200 bg-white text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700")}>
            <Power size={14} /> {globalKillSwitch ? "Kill switch on" : "Kill switch"}
          </button>
        </div>
      </div>

      <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active agents" value={String(activeAgents)} note={`Across ${integrationCount} integrations`} icon={<Bot size={18} />} tone="bg-violet-50 text-violet-700" />
        <StatCard label="Logged requests" value={requestCount.toLocaleString()} note="Persisted in Supabase" icon={<ShieldCheck size={18} />} tone="bg-guard-50 text-guard-700" />
        <StatCard label="Blocked actions" value={String(blockedCount)} note="You’re in control" icon={<Shield size={18} />} tone="bg-rose-50 text-rose-600" />
        <StatCard label="Authorized purchases" value={`$${monthlySpend.toFixed(2)}`} note="Gateway-approved amount" icon={<WalletCards size={18} />} tone="bg-amber-50 text-amber-700" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,1fr)]">
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-5 sm:px-6">
            <div>
              <h2 className="text-sm font-bold text-ink">Recent activity</h2>
              <p className="mt-1 text-xs text-slate-400">Plain English. No technical noise.</p>
            </div>
            <button type="button" onClick={() => goTo("activity")} className="inline-flex items-center gap-1 text-xs font-semibold text-guard-700 hover:text-guard-900">View all <ChevronRight size={14} /></button>
          </div>
          <div>
            {activities.slice(0, 5).map((event) => (
              <ActivityRow key={event.id} event={event} agent={agents.find((agent) => agent.id === event.agentId)} compact expanded={expandedEvent === event.id} onToggle={() => setExpandedEvent(expandedEvent === event.id ? null : event.id)} />
            ))}
            {activities.length === 0 && <div className="px-6 py-10 text-center"><Activity size={24} className="mx-auto text-slate-300" /><p className="mt-3 text-xs font-semibold text-slate-600">No activity yet</p><p className="mt-1 text-[11px] text-slate-400">Real gateway decisions will appear here after they are persisted.</p></div>}
          </div>
        </section>

        <div className="space-y-6">
          <section className="relative overflow-hidden rounded-2xl bg-[#193c2b] p-6 text-white shadow-card">
            <div className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full border border-white/10" />
            <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full border border-white/10" />
            <div className="relative flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-white/60">Protection status</p>
                <h2 className="mt-2 text-xl font-bold tracking-[-0.03em]">{globalKillSwitch ? "Gateway is blocked." : "You’re protected."}</h2>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-guard-300 text-guard-950"><ShieldCheck size={23} /></div>
            </div>
            <p className="relative mt-3 max-w-xs text-xs leading-5 text-white/60">Every MCP request is authorized by the server before an agent can act.</p>
            <div className="relative mt-5 space-y-3 border-t border-white/10 pt-4">
              <div className="flex items-center justify-between text-xs"><span className="text-white/60">MCP gateway</span><span className={cn("flex items-center gap-1.5 font-medium", globalKillSwitch ? "text-rose-300" : "text-guard-300")}><span className={cn("h-1.5 w-1.5 rounded-full", globalKillSwitch ? "bg-rose-300" : "bg-guard-300")} /> {globalKillSwitch ? "Kill switch active" : "Online"}</span></div>
              <div className="flex items-center justify-between text-xs"><span className="text-white/60">Data redaction</span><span className="font-medium text-white/90">{privacy.enabled ? "On" : "Off"}</span></div>
              <div className="flex items-center justify-between text-xs"><span className="text-white/60">Active rules</span><span className="font-medium text-white/90">{rules.filter((rule) => rule.enabled).length}</span></div>
            </div>
            <button type="button" onClick={() => goTo("gateway")} className="relative mt-5 inline-flex items-center gap-1 text-xs font-semibold text-guard-300 hover:text-white">Open gateway <ArrowRight size={14} /></button>
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">Authorized purchases</p>
                <p className="mt-2 text-2xl font-bold tracking-[-0.05em] text-ink">${monthlySpend.toFixed(2)} <span className="text-xs font-normal tracking-normal text-slate-400">/ ${monthlyLimit}</span></p>
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><WalletCards size={18} /></div>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-guard-500" style={{ width: `${budgetPercentage}%` }} /></div>
            <div className="mt-3 flex items-center justify-between text-[11px]"><span className={cn("flex items-center gap-1 font-medium", monthlySpend <= monthlyLimit ? "text-guard-700" : "text-rose-600")}><CheckCircle2 size={12} /> {monthlySpend <= monthlyLimit ? "Within your budget" : "Budget exceeded"}</span><button type="button" onClick={() => goTo("rules")} className="font-semibold text-slate-500 hover:text-guard-700">View rules</button></div>
          </section>
        </div>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,1fr)]">
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-5 sm:px-6">
            <div><h2 className="text-sm font-bold text-ink">Your AI agents</h2><p className="mt-1 text-xs text-slate-400">{agents.length} connected · {activeAgents} active</p></div>
            <button type="button" onClick={() => goTo("agents")} className="inline-flex items-center gap-1 text-xs font-semibold text-guard-700 hover:text-guard-900">Manage all <ChevronRight size={14} /></button>
          </div>
          <div>
            {agents.length === 0 && <div className="px-6 py-8 text-center"><Bot size={24} className="mx-auto text-slate-300" /><p className="mt-3 text-xs font-semibold text-slate-600">No agents registered</p><p className="mt-1 text-[11px] text-slate-400">Register an MCP agent or start Google OAuth setup.</p></div>}
            {agents.slice(0, 4).map((agent) => (
              <div key={agent.id} className="flex items-center gap-3 border-b border-slate-100 px-5 py-3.5 last:border-b-0 sm:px-6">
                <AgentGlyph agent={agent} size="sm" />
                <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-semibold text-ink">{agent.name}</p><p className="mt-0.5 truncate text-[11px] text-slate-400">{agent.category}</p></div>
                <div className="hidden sm:block"><AgentStatusBadge status={agent.status} /></div>
                <div className="ml-auto flex items-center gap-2">
                  <span className="hidden text-[10px] text-slate-400 md:inline">{agent.lastActive}</span>
                  <button type="button" onClick={() => toggleAgent(agent.id)} aria-label={`${agent.status === "active" ? "Pause" : "Resume"} ${agent.name}`} className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"><Power size={15} /></button>
                  <button type="button" onClick={() => setSelectedAgentId(agent.id)} className="rounded-lg px-2 py-1.5 text-[11px] font-semibold text-guard-700 hover:bg-guard-50">Manage</button>
                </div>
              </div>
            ))}
          </div>
        </section>
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card"><RequestChart activities={activities} /></section>
      </div>

      <button type="button" onClick={() => goTo("privacy")} className="mt-6 flex w-full flex-col items-start justify-between gap-4 rounded-2xl border border-violet-200/70 bg-gradient-to-r from-violet-50 to-white p-5 text-left transition hover:border-violet-300 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-700"><LockKeyhole size={19} /></div><div><p className="text-sm font-semibold text-ink">Sensitive data stays private.</p><p className="mt-1 text-xs text-slate-500">Cards, passwords and CNICs are masked before agents see them.</p></div></div>
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-violet-700">Test privacy masking <ArrowRight size={14} /></span>
      </button>
    </>
  );

  const renderAgents = () => (
    <>
      <PageHeader title="Your AI agents" description="One place to see what each agent can do — and stop it instantly.">
        <button type="button" onClick={openConnect} className="inline-flex items-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-guard-900"><Plus size={15} /> Connect agent</button>
      </PageHeader>
      <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-guard-200 bg-guard-50 px-5 py-4">
        <ShieldCheck size={20} className="text-guard-700" />
        <p className="text-xs font-medium text-guard-900">{activeAgents} agents active</p><span className="text-guard-300">·</span><p className="text-xs text-guard-700">{agents.length - activeAgents} paused or revoked</p><span className="ml-auto hidden text-[11px] text-guard-600 sm:inline">Authorization is enforced by the server</span>
      </div>
      <div className="mt-6 grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
        {agents.map((agent) => <AgentCard key={agent.id} agent={agent} onManage={() => setSelectedAgentId(agent.id)} onToggle={() => toggleAgent(agent.id)} />)}
      </div>
      <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white/50 p-6 text-center">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500"><Plus size={19} /></div>
        <h3 className="mt-3 text-sm font-semibold text-ink">Bring another AI agent into the fold</h3>
        <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-slate-500">Connect ChatGPT, Claude MCP, Zapier or your own agent with a virtual API key.</p>
        <button type="button" onClick={openConnect} className="mt-4 text-xs font-semibold text-guard-700 hover:text-guard-900">Explore integrations →</button>
      </div>
    </>
  );

  const renderActivity = () => (
    <>
      <PageHeader title="Activity log" description="Every read, send, booking and block — translated into plain English.">
        <button type="button" onClick={exportActivities} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 shadow-sm transition hover:bg-slate-50"><Download size={15} /> Export CSV</button>
      </PageHeader>
      <div className="mt-6 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-xs"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={activitySearch} onChange={(event) => setActivitySearch(event.target.value)} placeholder="Search activity..." className="w-full rounded-lg border border-slate-200 bg-slate-50/60 py-2.5 pl-9 pr-3 text-xs outline-none transition placeholder:text-slate-400 focus:border-guard-400 focus:bg-white focus:ring-2 focus:ring-guard-100" /></div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Filter size={14} className="mr-1 text-slate-400" />
            {[{ id: "all", label: "All activity" }, { id: "read", label: "Reads" }, { id: "send", label: "Messages" }, { id: "payment", label: "Payments" }, { id: "blocked", label: "Blocked" }].map((filter) => <button key={filter.id} type="button" onClick={() => setActivityFilter(filter.id)} className={cn("rounded-lg px-3 py-2 text-[11px] font-semibold transition", activityFilter === filter.id ? "bg-ink text-white" : "text-slate-500 hover:bg-slate-100")}>{filter.label}</button>)}
          </div>
        </div>
      </div>
      <section className="mt-5 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6"><div><h2 className="text-sm font-bold text-ink">Timeline</h2><p className="mt-1 text-xs text-slate-400">{filteredActivities.length} events · Newest first</p></div><span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-medium text-slate-500">Newest first</span></div>
        {filteredActivities.length ? filteredActivities.map((event) => <ActivityRow key={event.id} event={event} agent={agents.find((agent) => agent.id === event.agentId)} expanded={expandedEvent === event.id} onToggle={() => setExpandedEvent(expandedEvent === event.id ? null : event.id)} />) : <div className="p-12 text-center"><Activity size={28} className="mx-auto text-slate-300" /><h3 className="mt-3 text-sm font-semibold text-ink">No matching activity</h3><p className="mt-1 text-xs text-slate-400">Try a different filter or search term.</p></div>}
      </section>
    </>
  );

  const renderRules = () => (
    <>
      <PageHeader title="Rules & limits" description="Set the boundaries. AgentGuard checks every action before it happens.">
        <button type="button" onClick={() => setRuleOpen(true)} className="inline-flex items-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-guard-900"><Plus size={15} /> Add rule</button>
      </PageHeader>
      <div className="mt-6 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-2xl bg-ink p-6 text-white shadow-card">
          <div className="flex items-start justify-between"><div><p className="text-xs font-medium text-white/55">Monthly authorized-purchase budget</p><p className="mt-2 text-3xl font-bold tracking-[-0.05em]">${monthlySpend.toFixed(2)} <span className="text-sm font-normal tracking-normal text-white/40">of ${monthlyLimit}</span></p></div><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-guard-300"><WalletCards size={21} /></div></div>
          <div className="mt-6 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-guard-300" style={{ width: `${budgetPercentage}%` }} /></div>
          <div className="mt-3 flex items-center justify-between text-[11px]"><span className="text-white/50">{budgetPercentage.toFixed(0)}% used</span><span className="text-guard-300">${budgetRemaining.toFixed(2)} remaining</span></div>
        </section>
        <section className="rounded-2xl border border-guard-200 bg-guard-50 p-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-guard-700 shadow-sm"><ShieldCheck size={20} /></div>
          <h2 className="mt-4 text-sm font-bold text-guard-950">Rules run in real time</h2><p className="mt-2 text-xs leading-5 text-guard-800/70">The MCP gateway applies these rules to each authorization request and logs the decision — automatically.</p>
          <button type="button" onClick={() => goTo("gateway")} className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-guard-800">Test a request <ArrowRight size={14} /></button>
        </section>
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {rules.map((rule) => <section key={rule.id} className={cn("rounded-2xl border bg-white p-5 shadow-card transition", rule.enabled ? "border-slate-200/80" : "border-slate-200/60 opacity-70")}>
          <div className="flex items-start gap-4"><RuleGlyph rule={rule} /><div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-3"><h2 className="text-sm font-bold text-ink">{rule.title}</h2><Toggle checked={rule.enabled} onChange={() => toggleRule(rule.id)} label={`Toggle ${rule.title}`} /></div><p className="mt-2 text-xs leading-5 text-slate-500">{rule.description}</p>{rule.value && <div className="mt-4 inline-flex rounded-lg bg-slate-100 px-3 py-2 text-[11px] font-semibold text-slate-600">{rule.value}</div>}</div></div>
        </section>)}
      </div>
      <div className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5"><AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-600" /><div><h3 className="text-xs font-bold text-amber-900">Approval means approval</h3><p className="mt-1 text-xs leading-5 text-amber-800/70">Rules marked “review” pause the action and ask you first. They never silently complete a sensitive action.</p></div></div>
    </>
  );

  const renderPrivacy = () => (
    <>
      <PageHeader title="Privacy masking" description="Sensitive details are replaced before they leave AgentGuard.">
        <span className={cn("inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold", privacy.enabled ? "bg-guard-50 text-guard-800" : "bg-slate-100 text-slate-500")}><ShieldCheck size={15} /> Masking {privacy.enabled ? "active" : "off"}</span>
      </PageHeader>
      <div className="mt-6 grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card">
          <div className="flex items-start justify-between gap-4"><div><h2 className="text-sm font-bold text-ink">What should we mask?</h2><p className="mt-1 text-xs leading-5 text-slate-400">Choose the details agents should never see.</p></div><Toggle checked={privacy.enabled} onChange={() => void updatePrivacySetting({ enabled: !privacy.enabled })} label="Toggle sensitive data masking" /></div>
          <div className="mt-6 divide-y divide-slate-100">
            {[{ key: "card" as const, label: "Payment cards", description: "Mask card numbers, keep only the last 4 digits", icon: CreditCard }, { key: "password" as const, label: "Passwords & credentials", description: "Replace passwords before they reach an agent", icon: KeyRound }, { key: "cnic" as const, label: "CNIC / national ID", description: "Hide identity numbers while preserving context", icon: UserRound }, { key: "id" as const, label: "Other identity documents", description: "Mask passport and driving licence details", icon: FileText }].map((item) => <div key={item.key} className="flex items-center gap-3 py-4"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500"><item.icon size={17} /></div><div className="min-w-0 flex-1"><p className="text-xs font-semibold text-ink">{item.label}</p><p className="mt-1 text-[11px] leading-4 text-slate-400">{item.description}</p></div><Toggle checked={privacy.enabled && privacy[item.key]} onChange={() => void updatePrivacySetting({ [item.key]: !privacy[item.key] } as Partial<PrivacySettings>)} label={`Toggle ${item.label} masking`} /></div>)}
          </div>
          <div className="mt-4 rounded-xl bg-guard-50 p-4"><div className="flex items-center gap-2 text-xs font-semibold text-guard-900"><LockKeyhole size={15} /> AES-256 encryption ready</div><p className="mt-1.5 text-[11px] leading-5 text-guard-800/70">AES-256-GCM envelope encryption is implemented for server-side integration credentials. Browser snapshots never include ciphertext.</p></div>
        </section>
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5"><div><h2 className="text-sm font-bold text-ink">Live masking test</h2><p className="mt-1 text-xs text-slate-400">Try it with a sample invoice — no real data needed.</p></div><button type="button" onClick={() => setPrivacyDraft(SAMPLE_PAYLOAD)} className="text-[11px] font-semibold text-slate-500 hover:text-guard-700">Reset sample</button></div>
          <div className="grid gap-5 p-6 lg:grid-cols-2">
            <div><label htmlFor="privacy-input" className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Your original text</label><textarea id="privacy-input" value={privacyDraft} onChange={(event) => setPrivacyDraft(event.target.value)} rows={10} className="mt-2 w-full resize-none rounded-xl border border-slate-200 bg-slate-50/60 p-3 font-mono text-[11px] leading-5 text-slate-600 outline-none transition focus:border-violet-400 focus:bg-white focus:ring-2 focus:ring-violet-100" /></div>
            <div><div className="flex items-center justify-between"><label htmlFor="privacy-output" className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Agent-visible payload</label><span className={cn("rounded-full px-2 py-1 text-[9px] font-semibold", privacy.enabled ? "bg-violet-50 text-violet-700" : "bg-amber-50 text-amber-700")}>{privacy.enabled ? "SAFE TO SHARE" : "MASKING OFF"}</span></div><pre id="privacy-output" className="mt-2 min-h-[190px] whitespace-pre-wrap break-words rounded-xl border border-violet-200 bg-violet-50/60 p-3 font-mono text-[11px] leading-5 text-violet-900">{maskingLoading ? "Masking with your saved settings…" : maskingError ? "Redaction unavailable — no unredacted text is shown." : masking.redacted || "Your redacted text will appear here."}</pre></div>
          </div>
          <div className="border-t border-slate-100 px-6 py-4"><div className="flex flex-wrap items-center gap-2">{masking.findings.length ? masking.findings.map((finding, index) => <span key={`${finding.type}-${index}`} className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-medium text-violet-700"><ShieldCheck size={12} />{finding.label} masked</span>) : <span className="text-[11px] text-slate-400">No sensitive details detected in this sample.</span>}</div></div>
        </section>
      </div>
    </>
  );

  const renderGateway = () => (
    <>
      <PageHeader title="MCP gateway" description="Authorize MCP requests and inspect the server-side decision.">
        <span className={cn("inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold", globalKillSwitch ? "bg-rose-50 text-rose-700" : "bg-guard-50 text-guard-800")}><span className={cn("h-2 w-2 rounded-full", globalKillSwitch ? "bg-rose-500" : "bg-guard-500")} /> {globalKillSwitch ? "Gateway blocked" : "Gateway online"}</span>
      </PageHeader>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card">
          <div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-guard-50 text-guard-700"><Waypoints size={20} /></div><div><h2 className="text-sm font-bold text-ink">Test a guarded request</h2><p className="mt-1 text-xs text-slate-400">See how the rules engine responds.</p></div></div>
          <form onSubmit={runGatewayTest} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2"><label className="block text-xs font-semibold text-slate-600">Agent<select value={gatewayForm.agentId} onChange={(event) => setGatewayForm((current) => ({ ...current, agentId: event.target.value }))} className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-normal outline-none focus:border-guard-400 focus:ring-2 focus:ring-guard-100"><option value="" disabled>Select an agent</option>{agents.map((agent) => <option key={agent.id} value={agent.id}>{agent.name} ({agent.status})</option>)}</select></label><label className="block text-xs font-semibold text-slate-600">Action<select value={gatewayForm.action} onChange={(event) => setGatewayForm((current) => ({ ...current, action: event.target.value as GuardRequest["action"] }))} className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-normal outline-none focus:border-guard-400 focus:ring-2 focus:ring-guard-100"><option value="read">Read data</option><option value="send">Send message</option><option value="purchase">Make a purchase</option><option value="delete">Delete a file</option><option value="access">Access a resource</option></select></label></div>
            <div className="grid gap-4 sm:grid-cols-2"><label className="block text-xs font-semibold text-slate-600">Amount (optional)<input type="number" min="0" step="0.01" value={gatewayForm.amount} onChange={(event) => setGatewayForm((current) => ({ ...current, amount: event.target.value }))} placeholder="0.00" className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-normal outline-none focus:border-guard-400 focus:ring-2 focus:ring-guard-100" /></label><label className="block text-xs font-semibold text-slate-600">Recipient<input value={gatewayForm.recipient} onChange={(event) => setGatewayForm((current) => ({ ...current, recipient: event.target.value }))} className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-normal outline-none focus:border-guard-400 focus:ring-2 focus:ring-guard-100" /></label></div>
            <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3"><ShieldCheck size={17} className="shrink-0 text-guard-600" /><span><span className="block text-xs font-semibold text-slate-700">Server-derived approval checks</span><span className="mt-0.5 block text-[11px] text-slate-400">New-recipient status comes from your persisted recipient history, never this form. After approval, rerun the identical request to consume it once.</span></span></div>
            <label className="block text-xs font-semibold text-slate-600">Request payload<textarea value={gatewayForm.data} onChange={(event) => setGatewayForm((current) => ({ ...current, data: event.target.value }))} rows={5} className="mt-2 w-full resize-none rounded-lg border border-slate-200 bg-slate-50/60 p-3 font-mono text-[11px] leading-5 outline-none focus:border-guard-400 focus:bg-white focus:ring-2 focus:ring-guard-100" /></label>
            <button type="submit" disabled={gatewayLoading} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-ink px-4 py-3 text-xs font-semibold text-white transition hover:bg-guard-900 disabled:cursor-wait disabled:opacity-60"><PlayIcon loading={gatewayLoading} />{gatewayLoading ? "Inspecting request..." : "Run gateway test"}<ArrowRight size={14} /></button>
          </form>
        </section>
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card">
            <div className="flex items-center justify-between"><h2 className="text-sm font-bold text-ink">Gateway decision</h2>{gatewayResult && <span className={cn("rounded-full px-2.5 py-1 text-[10px] font-bold uppercase", gatewayResult.decision === "allow" ? "bg-emerald-50 text-emerald-700" : gatewayResult.decision === "block" ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-700")}>{gatewayResult.decision}</span>}</div>
            {gatewayResult ? <div className="mt-5"><div className={cn("flex items-start gap-3 rounded-xl p-4", gatewayResult.decision === "allow" ? "bg-emerald-50" : gatewayResult.decision === "block" ? "bg-rose-50" : "bg-amber-50")}>{gatewayResult.decision === "allow" ? <CheckCircle2 size={20} className="shrink-0 text-emerald-600" /> : gatewayResult.decision === "block" ? <Shield size={20} className="shrink-0 text-rose-600" /> : <AlertTriangle size={20} className="shrink-0 text-amber-600" />}<div><p className="text-xs font-bold text-ink">{gatewayResult.decision === "allow" ? "Request allowed" : gatewayResult.decision === "block" ? "Request blocked" : "Approval required"}</p><p className="mt-1 text-[11px] leading-5 text-slate-600">{gatewayResult.reason}</p></div></div><div className="mt-4"><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Redacted payload</p><pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-3 font-mono text-[10px] leading-5 text-slate-600">{gatewayResult.redactedData || "No payload supplied"}</pre></div>{gatewayResult.findings.length > 0 && <p className="mt-3 flex items-center gap-1.5 text-[11px] font-medium text-violet-700"><ShieldCheck size={14} />{gatewayResult.findings.length} sensitive field{gatewayResult.findings.length === 1 ? "" : "s"} masked</p>}</div> : <div className="mt-5 rounded-xl border border-dashed border-slate-200 p-5 text-center"><CircleDot size={24} className="mx-auto text-slate-300" /><p className="mt-3 text-xs font-medium text-slate-500">Run a test to see the decision</p><p className="mt-1 text-[11px] leading-5 text-slate-400">The gateway will inspect, redact, apply your rules, and log the result.</p></div>}
          </section>
          <section className="rounded-2xl bg-ink p-6 text-white shadow-card"><div><p className="text-xs font-medium text-white/55">Scoped virtual key</p><p className="mt-2 font-mono text-sm text-guard-300">{agents.find((agent) => agent.id === gatewayForm.agentId)?.keyPrefix || "No agent selected"}</p></div><p className="mt-4 border-t border-white/10 pt-4 text-[11px] leading-5 text-white/50">Agents never receive your original OAuth tokens. Plaintext virtual keys are shown once at creation; Supabase stores only hashes.</p></section>
        </div>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[{ n: "01", title: "Inspect", text: "MCP requests arrive here first", icon: Search }, { n: "02", title: "Redact", text: "Saved privacy rules are applied", icon: LockKeyhole }, { n: "03", title: "Decide", text: "Your rules make the call", icon: SlidersHorizontal }, { n: "04", title: "Log", text: "A clear record is saved", icon: Activity }].map((step) => <div key={step.n} className="rounded-2xl border border-slate-200/80 bg-white p-5"><div className="flex items-center justify-between"><span className="text-[10px] font-bold text-guard-600">{step.n}</span><step.icon size={17} className="text-slate-400" /></div><h3 className="mt-4 text-sm font-bold text-ink">{step.title}</h3><p className="mt-1 text-[11px] leading-5 text-slate-400">{step.text}</p></div>)}</div>
    </>
  );

  const renderApprovals = () => {
    const pending = approvals.filter((approval) => approval.status === "pending" && new Date(approval.expiresAt).getTime() > Date.now());
    const history = approvals.filter((approval) => !pending.includes(approval));
    return <>
      <PageHeader title="Approvals" description="Review sensitive actions before AgentGuard can authorize them.">
        <span className="rounded-full bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700">{pending.length} pending</span>
      </PageHeader>
      <div className="mt-6 space-y-4">
        {pending.length === 0 && <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center"><CheckCircle2 size={28} className="mx-auto text-guard-500" /><h2 className="mt-3 text-sm font-bold text-ink">No actions waiting for you</h2><p className="mt-1 text-xs text-slate-400">New gateway approval requests will appear here.</p></div>}
        {pending.map((approval) => <section key={approval.id} className="rounded-2xl border border-amber-200 bg-white p-6 shadow-card">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start"><div><div className="flex items-center gap-2"><span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700">NEEDS REVIEW</span><span className="text-[11px] text-slate-400">{approval.agentName} · {approval.action}</span></div><h2 className="mt-3 text-base font-bold text-ink">{approval.reason}</h2><p className="mt-1 text-xs text-slate-400">Expires {new Date(approval.expiresAt).toLocaleString()}</p></div><div className="flex gap-2"><button type="button" onClick={() => void decideApproval(approval.id, "rejected")} className="rounded-lg border border-rose-200 px-4 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50">Reject</button><button type="button" onClick={() => void decideApproval(approval.id, "approved")} className="rounded-lg bg-guard-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-guard-900">Approve once</button></div></div>
          <div className="mt-5"><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Redacted request payload</p><pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-4 font-mono text-[11px] leading-5 text-slate-600">{approval.redactedPayload || "No payload supplied"}</pre></div>
          <p className="mt-3 text-[10px] leading-4 text-slate-400">Approval is bound to this exact request and can be used only once.</p>
        </section>)}
      </div>
      {history.length > 0 && <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card"><div className="border-b border-slate-100 px-6 py-4"><h2 className="text-sm font-bold text-ink">Recent decisions</h2></div>{history.slice(0, 10).map((approval) => <div key={approval.id} className="flex items-center gap-3 border-b border-slate-100 px-6 py-4 last:border-b-0"><div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold text-ink">{approval.agentName} · {approval.action}</p><p className="mt-1 truncate text-[11px] text-slate-400">{approval.reason}</p></div><span className={cn("rounded-full px-2.5 py-1 text-[10px] font-semibold capitalize", approval.status === "approved" ? "bg-emerald-50 text-emerald-700" : approval.status === "rejected" ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-500")}>{approval.status}</span></div>)}</section>}
    </>;
  };

  const renderPlans = () => (
    <>
      <PageHeader title="Simple plans. Real control." description="Start free, upgrade when your AI workflow grows.">
        <span className="rounded-full bg-guard-50 px-3 py-2 text-xs font-semibold text-guard-800">Plan preview · billing not connected</span>
      </PageHeader>
      <div className="mt-8 grid gap-5 lg:grid-cols-3">
        {plans.map((plan) => <section key={plan.name} className={cn("relative flex flex-col rounded-2xl border bg-white p-6 shadow-card", plan.current ? "border-guard-500 ring-2 ring-guard-100" : "border-slate-200/80")}>{plan.current && <span className="absolute right-5 top-5 rounded-full bg-guard-100 px-2.5 py-1 text-[10px] font-bold text-guard-800">CURRENT</span>}<div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600">{plan.name === "Free" ? <Shield size={19} /> : plan.name === "Pro" ? <Sparkles size={19} /> : <UserRound size={19} />}</div><h2 className="mt-5 text-base font-bold text-ink">{plan.name}</h2><p className="mt-1 text-xs text-slate-400">{plan.description}</p><div className="mt-5 flex items-end gap-1"><span className="text-3xl font-bold tracking-[-0.05em] text-ink">{plan.price}</span><span className="pb-1 text-xs text-slate-400">{plan.period}</span></div><div className="my-6 h-px bg-slate-100" /><ul className="flex-1 space-y-3">{plan.features.map((feature) => <li key={feature} className="flex items-start gap-2 text-xs text-slate-600"><span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-guard-100 text-guard-700"><CheckMark /></span>{feature}</li>)}</ul><button type="button" disabled={plan.current} onClick={() => notify(`${plan.name} is a packaging preview. Billing is not connected.`)} className={cn("mt-7 rounded-lg px-4 py-3 text-xs font-semibold transition", plan.current ? "cursor-default bg-guard-50 text-guard-700" : "bg-ink text-white hover:bg-guard-900")}>{plan.cta}</button></section>)}
      </div>
      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"><div><h2 className="text-sm font-bold text-ink">Your workspace</h2><p className="mt-1 text-xs text-slate-400">Personal workspace · Supabase Auth and PostgreSQL persistence</p></div><button type="button" onClick={() => notify("Your workspace uses Supabase Auth and server-enforced PostgreSQL policies.")} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"><Settings2 size={15} /> Workspace settings</button></div></div>
    </>
  );

  const renderPage = () => {
    switch (page) {
      case "agents": return renderAgents();
      case "activity": return renderActivity();
      case "rules": return renderRules();
      case "privacy": return renderPrivacy();
      case "gateway": return renderGateway();
      case "approvals": return renderApprovals();
      case "plans": return renderPlans();
      default: return renderOverview();
    }
  };

  if (authState === "loading") return <AuthScreen onAuthenticated={() => void refreshDashboard()} loading />;
  if (authState === "unauthenticated") return <AuthScreen onAuthenticated={() => void refreshDashboard()} />;
  if (authState === "configuration_error") return <AuthScreen onAuthenticated={() => void refreshDashboard()} configurationError />;
  if (authState === "error" || !user) {
    return <div className="flex min-h-screen items-center justify-center bg-[#f6f7f9] p-6"><div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-card"><Logo /><h1 className="mt-8 text-xl font-bold text-ink">Unable to load your workspace</h1><p className="mt-2 text-sm leading-6 text-slate-500">{authError || "Your secure session could not be verified."}</p><button type="button" onClick={() => void refreshDashboard()} className="mt-6 rounded-lg bg-ink px-4 py-2.5 text-xs font-semibold text-white">Try again</button></div></div>;
  }

  return (
    <div className="min-h-screen bg-[#f6f7f9] text-ink">
      {mobileNav && <button type="button" aria-label="Close navigation" onClick={() => setMobileNav(false)} className="fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-sm lg:hidden" />}
      <aside className={cn("fixed inset-y-0 left-0 z-50 flex w-[256px] flex-col bg-[#14251b] px-4 py-5 transition-transform lg:translate-x-0", mobileNav ? "translate-x-0" : "-translate-x-full")}>
        <div className="flex items-center justify-between px-2"><Logo light /><button type="button" onClick={() => setMobileNav(false)} className="rounded-lg p-1 text-white/50 lg:hidden" aria-label="Close menu"><X size={19} /></button></div>
        <div className="mt-7 rounded-xl border border-white/10 bg-white/[0.06] p-3"><div className="flex items-center gap-3"><div className="flex h-8 w-8 items-center justify-center rounded-lg bg-guard-300 text-xs font-bold text-guard-950">{userInitials}</div><div className="min-w-0"><p className="truncate text-xs font-semibold text-white">Personal workspace</p><p className="mt-0.5 text-[10px] text-white/40">Secure workspace · {agents.length} agents</p></div><ChevronDown size={14} className="ml-auto text-white/40" /></div></div>
        <nav className="mt-7 flex-1 space-y-1">
          <p className="mb-3 px-3 text-[9px] font-bold uppercase tracking-[0.18em] text-white/30">Control center</p>
          {navItems.map((item) => { const Icon = item.icon; const active = page === item.id; return <button key={item.id} type="button" onClick={() => goTo(item.id)} className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-xs font-medium transition", active ? "bg-guard-300 text-guard-950 shadow-sm" : "text-white/55 hover:bg-white/[0.07] hover:text-white")}><Icon size={17} strokeWidth={active ? 2.3 : 1.8} />{item.label}{item.id === "activity" && <span className={cn("ml-auto rounded-full px-1.5 py-0.5 text-[9px]", active ? "bg-guard-950/10" : "bg-white/10 text-white/50")}>{activities.length}</span>}</button>; })}
        </nav>
        <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.05] p-4"><div className="flex items-center gap-2 text-xs font-semibold text-white"><ShieldCheck size={16} className="text-guard-300" /> Shield is on</div><p className="mt-2 text-[10px] leading-4 text-white/40">Your agents can only act through AgentGuard.</p><div className="mt-3 flex items-center gap-1.5 text-[10px] font-medium text-guard-300"><span className="h-1.5 w-1.5 rounded-full bg-guard-300" /> All systems operational</div></div>
        <button type="button" onClick={() => goTo("plans")} className="mt-4 flex items-center gap-3 border-t border-white/10 px-2 pt-4 text-left"><div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#d9b8a3] text-[11px] font-bold text-[#503426]">{userInitials}</div><div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold text-white">{user.name}</p><p className="mt-0.5 text-[10px] text-white/40">{user.email}</p></div><Settings2 size={15} className="text-white/35" /></button>
      </aside>

      <div className="lg:pl-[256px]">
        <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/90 backdrop-blur-xl">
          <div className="flex h-[72px] items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button type="button" onClick={() => setMobileNav(true)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden" aria-label="Open navigation"><Menu size={20} /></button>
            <div className="hidden items-center gap-2 text-xs sm:flex"><span className="text-slate-400">Personal workspace</span><ChevronRight size={13} className="text-slate-300" /><span className="font-semibold text-slate-700">{pageMeta[page].title}</span></div>
            <div className="relative ml-auto w-full max-w-[230px] sm:max-w-[270px]"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={activitySearch} onChange={(event) => setActivitySearch(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") goTo("activity"); }} placeholder="Search activity..." aria-label="Search activity" className="w-full rounded-lg border border-transparent bg-slate-100/70 py-2.5 pl-9 pr-3 text-xs outline-none transition placeholder:text-slate-400 focus:border-guard-300 focus:bg-white focus:ring-2 focus:ring-guard-100" /></div>
            <button type="button" onClick={() => notify("You’re all caught up — no new alerts.")} className="relative rounded-lg p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-ink" aria-label="Notifications"><Bell size={18} /><span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-rose-500 ring-2 ring-white" /></button>
            <button type="button" onClick={() => void signOut()} className="rounded-lg p-2.5 text-slate-400 transition hover:bg-slate-100 hover:text-ink" aria-label="Sign out"><LogOut size={17} /></button>
            <button type="button" onClick={openConnect} className="hidden items-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-guard-900 sm:inline-flex"><Plus size={15} /> Connect agent</button>
          </div>
        </header>
        <main className="mx-auto max-w-[1500px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{renderPage()}</main>
      </div>

      <Modal open={connectOpen} onClose={() => setConnectOpen(false)} title="Connect an AI agent" description="Give your agent a scoped virtual key — not your original account credentials.">
        <form onSubmit={handleConnect}>
          <div className="grid grid-cols-2 gap-3">
            {connectOptions.map((option) => { const Icon = option.icon === "mail" ? Mail : option.icon === "calendar" ? CalendarDays : option.icon === "plane" ? PlaneIcon : option.icon === "code" ? Zap : Sparkles; const selected = connectChoice === option.id; return <button key={option.id} type="button" onClick={() => { setConnectChoice(option.id); setConnectName(""); }} className={cn("rounded-xl border p-3 text-left transition", selected ? "border-guard-500 bg-guard-50 ring-2 ring-guard-100" : "border-slate-200 hover:border-slate-300")}><div className={cn("flex h-8 w-8 items-center justify-center rounded-lg", selected ? "bg-guard-200 text-guard-900" : "bg-slate-100 text-slate-500")}><Icon size={16} /></div><p className="mt-3 text-xs font-semibold text-ink">{option.name}</p><p className="mt-1 text-[10px] leading-4 text-slate-400">{option.description}</p></button>; })}
          </div>
          <label className="mt-5 block text-xs font-semibold text-slate-600">Agent name<input value={connectName} onChange={(event) => setConnectName(event.target.value)} placeholder="e.g. My personal assistant" className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-xs font-normal outline-none focus:border-guard-400 focus:ring-2 focus:ring-guard-100" /></label>
          <div className="mt-5 flex items-start gap-3 rounded-xl bg-guard-50 p-4"><ShieldCheck size={18} className="mt-0.5 shrink-0 text-guard-700" /><p className="text-[11px] leading-5 text-guard-800/80">{connectChoice === "google" ? "AgentGuard will start Google OAuth with PKCE. Tokens are encrypted on the server and never returned to the browser." : "AgentGuard will create a revocable virtual API key. Your rules and privacy masking apply immediately."}</p></div>
          <div className="mt-6 flex justify-end gap-2"><button type="button" onClick={() => setConnectOpen(false)} className="rounded-lg px-4 py-2.5 text-xs font-semibold text-slate-500 hover:bg-slate-100">Cancel</button><button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-xs font-semibold text-white hover:bg-guard-900"><Plus size={14} /> Connect agent</button></div>
        </form>
      </Modal>

      <Modal open={!!selectedAgent} onClose={() => setSelectedAgentId(null)} title={selectedAgent?.name || "Agent details"} description={selectedAgent?.category}>
        {selectedAgent && <div>
          <div className="flex items-center gap-4"><AgentGlyph agent={selectedAgent} size="lg" /><div><AgentStatusBadge status={selectedAgent.status} /><p className="mt-2 text-xs text-slate-400">Last active {selectedAgent.lastActive.toLowerCase()}</p></div></div>
          <div className="mt-6"><h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Permissions</h3><div className="mt-3 space-y-2">{selectedAgent.permissions.map((permission) => <div key={permission} className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2.5 text-xs text-slate-600"><span className="flex h-4 w-4 items-center justify-center rounded-full bg-guard-100 text-guard-700"><CheckMark /></span>{permission}</div>)}</div></div>
          <div className="mt-5 rounded-xl border border-slate-200 p-4"><div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Virtual API key</p><p className="mt-2 font-mono text-xs text-slate-700">{selectedAgent.keyPrefix ? `${selectedAgent.keyPrefix}_••••` : "Key not created yet"}</p></div><button type="button" onClick={() => void rotateSelectedAgentKey()} className="rounded-lg border border-slate-200 px-3 py-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-50">Rotate key</button></div><p className="mt-3 text-[10px] leading-4 text-slate-400">Plaintext keys are shown once at creation. Supabase stores only their hashes.</p></div>
          <div className="mt-6 grid grid-cols-2 gap-3"><button type="button" disabled={selectedAgent.status === "revoked"} onClick={() => toggleAgent(selectedAgent.id)} className="rounded-lg border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"><Power size={14} className="mr-2 inline" />{selectedAgent.status === "active" ? "Pause access" : selectedAgent.status === "pending" ? "Complete setup" : selectedAgent.status === "revoked" ? "Reconnect required" : "Resume access"}</button><button type="button" onClick={() => revokeAgent(selectedAgent.id)} className="rounded-lg border border-rose-200 px-4 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50">Revoke access</button></div>
          <p className="mt-4 text-center text-[10px] leading-4 text-slate-400">Revoking disables this virtual key immediately. You can reconnect later.</p>
        </div>}
      </Modal>

      <Modal open={ruleOpen} onClose={() => setRuleOpen(false)} title="Create a protection rule" description="Tell AgentGuard when it should allow, block, or ask for approval.">
        <form onSubmit={handleAddRule} className="space-y-4">
          <label className="block text-xs font-semibold text-slate-600">Rule name<input required value={newRule.title} onChange={(event) => setNewRule((current) => ({ ...current, title: event.target.value }))} placeholder="e.g. Approve international payments" className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-xs font-normal outline-none focus:border-guard-400 focus:ring-2 focus:ring-guard-100" /></label>
          <label className="block text-xs font-semibold text-slate-600">What should AgentGuard do?<select value={newRule.type} onChange={(event) => setNewRule((current) => ({ ...current, type: event.target.value as GuardRule["type"] }))} className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-normal outline-none focus:border-guard-400 focus:ring-2 focus:ring-guard-100"><option value="approval">Ask for my approval</option><option value="spend">Enforce a spending limit</option><option value="delete">Review deletions</option><option value="privacy">Mask sensitive data</option></select></label>
          <label className="block text-xs font-semibold text-slate-600">Description<textarea value={newRule.description} onChange={(event) => setNewRule((current) => ({ ...current, description: event.target.value }))} placeholder="Describe this rule in plain English..." rows={3} className="mt-2 w-full resize-none rounded-lg border border-slate-200 px-3 py-2.5 text-xs font-normal outline-none focus:border-guard-400 focus:ring-2 focus:ring-guard-100" /></label>
          <label className="block text-xs font-semibold text-slate-600">Limit or condition (optional)<input value={newRule.value} onChange={(event) => setNewRule((current) => ({ ...current, value: event.target.value }))} placeholder="e.g. $20 or every new address" className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-xs font-normal outline-none focus:border-guard-400 focus:ring-2 focus:ring-guard-100" /></label>
          <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => setRuleOpen(false)} className="rounded-lg px-4 py-2.5 text-xs font-semibold text-slate-500 hover:bg-slate-100">Cancel</button><button type="submit" className="rounded-lg bg-ink px-4 py-2.5 text-xs font-semibold text-white hover:bg-guard-900">Activate rule</button></div>
        </form>
      </Modal>

      <Modal open={!!oneTimeKey} onClose={() => setOneTimeKey(null)} title="Your virtual key was created" description="Copy it now and store it in your agent’s secret manager. It will not be shown again.">
        {oneTimeKey && <div><div className="rounded-xl border border-guard-200 bg-guard-50 p-4"><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-guard-700">{oneTimeKey.name} · one-time key</p><code className="mt-3 block break-all font-mono text-xs leading-5 text-guard-950">{oneTimeKey.key}</code></div><div className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-[11px] leading-5 text-amber-800"><AlertTriangle size={16} className="mt-0.5 shrink-0" />Only a SHA-256 hash is stored in Supabase. Never commit this key to source control.</div><div className="mt-6 flex justify-end gap-2"><button type="button" onClick={() => setOneTimeKey(null)} className="rounded-lg px-4 py-2.5 text-xs font-semibold text-slate-500 hover:bg-slate-100">Done</button><button type="button" onClick={() => void copyText(oneTimeKey.key, "Virtual key copied")} className="inline-flex items-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-xs font-semibold text-white"><Copy size={14} /> Copy key</button></div></div>}
      </Modal>

      {toast && <Toast message={toast} onClose={closeToast} />}
    </div>
  );
}

function PlaneIcon(props: { size?: number }) {
  return <Send size={props.size} />;
}

function PlayIcon({ loading }: { loading: boolean }) {
  return loading ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <Zap size={14} />;
}
