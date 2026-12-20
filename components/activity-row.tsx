"use client";

import {
  ChevronDown,
  KeyRound,
  Mail,
  MessageSquare,
  Plane,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  WalletCards,
} from "lucide-react";
import type { Agent, ActivityEvent } from "@/lib/types";
import { AgentGlyph, ActivityStatusBadge, cn } from "./ui";

const actionIcons = {
  read: Mail,
  send: Send,
  delete: Trash2,
  purchase: WalletCards,
  access: KeyRound,
  rule: SlidersHorizontal,
};

export default function ActivityRow({
  event,
  agent,
  expanded = false,
  onToggle,
  compact = false,
}: {
  event: ActivityEvent;
  agent?: Agent;
  expanded?: boolean;
  onToggle?: () => void;
  compact?: boolean;
}) {
  const ActionIcon = actionIcons[event.action] || MessageSquare;
  return (
    <div className={cn("border-b border-slate-100 last:border-b-0", compact ? "px-5" : "px-5 sm:px-6")}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className="flex w-full items-start gap-3 py-4 text-left transition hover:bg-slate-50/70 sm:gap-4"
      >
        {agent ? (
          <AgentGlyph agent={agent} size="sm" />
        ) : (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
            <ActionIcon size={17} />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-[13px] font-semibold leading-5 text-ink sm:text-sm">{event.title}</span>
            <ActivityStatusBadge status={event.status} />
          </div>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            <span className="font-medium text-slate-600">{event.agentName}</span>
            <span className="mx-1.5 text-slate-300">·</span>
            {event.detail}
          </p>
          {event.sensitiveTypes && event.sensitiveTypes.length > 0 && (
            <div className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-violet-50 px-2 py-1 text-[10px] font-medium text-violet-700">
              <ShieldCheck size={12} />
              {event.sensitiveTypes.join(", ")} masked
            </div>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2 pt-0.5">
          <span className="whitespace-nowrap text-[11px] font-medium text-slate-400">{event.time}</span>
          <ChevronDown size={15} className={cn("text-slate-400 transition-transform", expanded && "rotate-180")} />
        </div>
      </button>
      {expanded && (
        <div className="mb-4 ml-12 rounded-xl border border-slate-200 bg-slate-50/80 p-4 sm:ml-14">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Request details</span>
            <span className="text-[10px] text-slate-400">{event.date}</span>
          </div>
          <dl className="grid gap-3 sm:grid-cols-2">
            {Object.entries(event.metadata || {}).map(([key, value]) => (
              <div key={key}>
                <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{key}</dt>
                <dd className="mt-0.5 break-words text-xs font-medium text-slate-700">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 flex items-center gap-2 border-t border-slate-200 pt-3 text-[11px] text-slate-500">
            <ShieldCheck size={14} className="text-guard-600" />
            Inspected and logged by AgentGuard
          </div>
        </div>
      )}
    </div>
  );
}
