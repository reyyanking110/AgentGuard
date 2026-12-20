"use client";

import { CircleDot } from "lucide-react";
import type { ActivityEvent } from "@/lib/types";

export default function RequestChart({ activities }: { activities: ActivityEvent[] }) {
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (6 - index));
    return date;
  });
  const dayLabels = days.map((day) => day.toLocaleDateString("en-US", { weekday: "short" }));
  const values = days.map((day) => activities.filter((event) => {
    if (!event.createdAt) return false;
    const created = new Date(event.createdAt);
    return created >= day && created < new Date(day.getTime() + 86_400_000);
  }).length);
  const max = Math.max(...values, 1);
  const coordinates = values.map((value, index) => ({ x: 18 + index * 53, y: 112 - (value / max) * 82 }));
  const linePath = coordinates.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" ");
  const areaPath = `${linePath} L ${coordinates[coordinates.length - 1].x} 120 L ${coordinates[0].x} 120 Z`;
  const weekTotal = values.reduce((total, value) => total + value, 0);

  return (
    <div>
      <div className="flex items-start justify-between gap-4">
        <div><p className="text-sm font-semibold text-ink">Requests inspected</p><p className="mt-1 text-xs text-slate-400">Last 7 days · persisted events</p></div>
        <span className="inline-flex items-center gap-1 rounded-full bg-guard-50 px-2 py-1 text-[10px] font-semibold text-guard-700"><CircleDot size={12} /> Live data</span>
      </div>
      <div className="mt-3 flex items-end gap-2"><span className="text-2xl font-bold tracking-[-0.04em] text-ink">{weekTotal.toLocaleString()}</span><span className="pb-1 text-[11px] text-slate-400">events this week</span></div>
      <div className="mt-3">
        <svg viewBox="0 0 350 140" className="h-[130px] w-full overflow-visible" role="img" aria-label="Persisted requests inspected over the last seven days">
          <defs><linearGradient id="requestArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#78a98a" stopOpacity="0.28" /><stop offset="100%" stopColor="#78a98a" stopOpacity="0" /></linearGradient></defs>
          <line x1="18" y1="30" x2="336" y2="30" stroke="#edf0ed" strokeWidth="1" /><line x1="18" y1="70" x2="336" y2="70" stroke="#edf0ed" strokeWidth="1" /><line x1="18" y1="112" x2="336" y2="112" stroke="#edf0ed" strokeWidth="1" />
          <path d={areaPath} fill="url(#requestArea)" /><path d={linePath} fill="none" stroke="#4f8665" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          {coordinates.map((point, index) => <circle key={dayLabels[index]} cx={point.x} cy={point.y} r={index === coordinates.length - 1 ? 4 : 2.5} fill="#fff" stroke="#4f8665" strokeWidth="2" />)}
        </svg>
        <div className="-mt-1 flex justify-between px-1 text-[10px] font-medium text-slate-400">{dayLabels.map((label) => <span key={label}>{label}</span>)}</div>
      </div>
    </div>
  );
}
