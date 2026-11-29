import React from 'react';

type BadgeTone = 'emerald' | 'cyan' | 'amber' | 'red' | 'slate';

const TONE_MAP: Record<BadgeTone, string> = {
  emerald: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  cyan: 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30',
  amber: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
  red: 'bg-red-500/10 text-red-400 border-red-500/30',
  slate: 'bg-slate-700/30 text-slate-300 border-slate-600/40',
};

const VALUE_TONE: Record<string, BadgeTone> = {
  ACTIVE: 'emerald',
  HEALTHY: 'emerald',
  CONNECTED: 'emerald',
  COMPLETED: 'emerald',
  RESOLVED: 'emerald',
  IDLE: 'slate',
  DISPATCHED: 'cyan',
  EN_ROUTE: 'cyan',
  TRANSPORTING: 'cyan',
  ON_SCENE: 'amber',
  RETURNING: 'cyan',
  SCHEDULED: 'cyan',
  IN_PROGRESS: 'amber',
  WARNING: 'amber',
  DEGRADED: 'amber',
  WEAK: 'amber',
  MEDIUM: 'amber',
  ACKNOWLEDGED: 'amber',
  CRITICAL: 'red',
  OVERDUE: 'red',
  HIGH: 'red',
  OFFLINE: 'red',
  LOST: 'red',
  DISCONNECTED: 'red',
  MAINTENANCE: 'amber',
  INFO: 'cyan',
  LOW: 'slate',
};

export function StatusBadge({
  value,
  tone,
  className = '',
}: {
  value: string;
  tone?: BadgeTone;
  className?: string;
}) {
  const resolvedTone = tone ?? VALUE_TONE[value.toUpperCase()] ?? 'slate';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider ${TONE_MAP[resolvedTone]} ${className}`}
    >
      {value.replace(/_/g, ' ')}
    </span>
  );
}
