"use client";

import { useEffect, type ReactNode } from "react";
import {
  AlertTriangle,
  Bot,
  CalendarDays,
  Check,
  CheckCircle2,
  Code2,
  FileText,
  Mail,
  Plane,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import type { Agent, AgentStatus, ActivityEvent } from "@/lib/types";

export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function Logo({ compact = false, light = false }: { compact?: boolean; light?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className={cn(
        "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
        light ? "bg-guard-300 text-guard-950" : "bg-ink text-guard-300",
      )}>
        <ShieldCheck size={22} strokeWidth={2.2} />
      </div>
      {!compact && (
        <div>
          <div className={cn("text-[19px] font-bold tracking-[-0.04em]", light ? "text-white" : "text-ink")}>
            AgentGuard
          </div>
          <div className={cn("text-[9px] font-semibold uppercase tracking-[0.18em]", light ? "text-white/45" : "text-slate-400")}>
            Privacy control center
          </div>
        </div>
      )}
    </div>
  );
}

const agentIcons = {
  mail: Mail,
  plane: Plane,
  calendar: CalendarDays,
  file: FileText,
  sparkles: Sparkles,
  code: Code2,
  zap: Zap,
};

const agentColors: Record<Agent["color"], string> = {
  violet: "bg-violet-100 text-violet-700",
  amber: "bg-amber-100 text-amber-700",
  blue: "bg-sky-100 text-sky-700",
  purple: "bg-purple-100 text-purple-700",
  green: "bg-emerald-100 text-emerald-700",
  slate: "bg-slate-100 text-slate-600",
};

export function AgentGlyph({ agent, size = "md" }: { agent: Pick<Agent, "icon" | "color">; size?: "sm" | "md" | "lg" }) {
  const Icon = agentIcons[agent.icon] || Bot;
  return (
    <div className={cn(
      "flex shrink-0 items-center justify-center rounded-xl",
      agentColors[agent.color],
      size === "sm" ? "h-9 w-9" : size === "lg" ? "h-14 w-14 rounded-2xl" : "h-11 w-11",
    )}>
      <Icon size={size === "sm" ? 17 : size === "lg" ? 25 : 20} strokeWidth={1.9} />
    </div>
  );
}

export function AgentStatusBadge({ status }: { status: AgentStatus }) {
  const config = {
    active: { label: "Active", classes: "bg-emerald-50 text-emerald-700 ring-emerald-600/10", dot: "bg-emerald-500" },
    paused: { label: "Paused", classes: "bg-amber-50 text-amber-700 ring-amber-600/10", dot: "bg-amber-500" },
    revoked: { label: "Revoked", classes: "bg-rose-50 text-rose-700 ring-rose-600/10", dot: "bg-rose-500" },
    pending: { label: "Setup needed", classes: "bg-slate-100 text-slate-600 ring-slate-500/10", dot: "bg-slate-400" },
  }[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset", config.classes)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", config.dot)} />
      {config.label}
    </span>
  );
}

export function ActivityStatusBadge({ status }: { status: ActivityEvent["status"] }) {
  const config = {
    allowed: { label: "Allowed", icon: CheckCircle2, classes: "text-emerald-700 bg-emerald-50" },
    blocked: { label: "Blocked", icon: XCircle, classes: "text-rose-700 bg-rose-50" },
    review: { label: "Needs review", icon: AlertTriangle, classes: "text-amber-700 bg-amber-50" },
    redacted: { label: "Masked", icon: ShieldCheck, classes: "text-violet-700 bg-violet-50" },
  }[status];
  const Icon = config.icon;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-semibold", config.classes)}>
      <Icon size={12} />
      {config.label}
    </span>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={cn(
        "relative h-6 w-11 shrink-0 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-guard-500 focus:ring-offset-2",
        checked ? "bg-guard-600" : "bg-slate-200",
      )}
    >
      <span className={cn(
        "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform",
        checked ? "translate-x-[22px]" : "translate-x-0.5",
      )} />
    </button>
  );
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-sm" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn("max-h-[90vh] w-full overflow-y-auto rounded-2xl bg-white shadow-float", wide ? "max-w-2xl" : "max-w-md")}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
          <div>
            <h2 className="text-lg font-bold tracking-[-0.02em] text-ink">{title}</h2>
            {description && <p className="mt-1 text-sm leading-6 text-slate-500">{description}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700">
            <X size={19} />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export function Toast({ message, onClose }: { message: string; onClose: () => void }) {
  useEffect(() => {
    const timeout = window.setTimeout(onClose, 4200);
    return () => window.clearTimeout(timeout);
  }, [message, onClose]);
  return (
    <div className="fixed bottom-6 right-6 z-[70] flex max-w-sm items-center gap-3 rounded-xl bg-ink px-4 py-3 text-sm font-medium text-white shadow-float">
      <CheckCircle2 size={19} className="shrink-0 text-guard-300" />
      <span className="leading-5">{message}</span>
      <button type="button" onClick={onClose} aria-label="Dismiss notification" className="ml-2 text-white/50 hover:text-white">
        <X size={16} />
      </button>
    </div>
  );
}

export function CheckMark() {
  return <Check size={14} strokeWidth={3} />;
}
