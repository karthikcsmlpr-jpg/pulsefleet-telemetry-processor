import React from 'react';
import type { LucideIcon } from 'lucide-react';

export function KpiCard({
  label,
  value,
  subtext,
  icon: Icon,
  accent = 'cyan',
}: {
  label: string;
  value: string | number;
  subtext?: string;
  icon: LucideIcon;
  accent?: 'cyan' | 'emerald' | 'amber' | 'red' | 'slate';
}) {
  const accentRing = {
    cyan: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
    emerald: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    amber: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    red: 'text-red-400 bg-red-500/10 border-red-500/20',
    slate: 'text-slate-300 bg-slate-700/30 border-slate-600/30',
  }[accent];

  return (
    <div className="rounded-xl border border-slate-800/90 bg-[#0D1322] p-4 transition-colors hover:border-slate-700">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{label}</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-100">{value}</p>
          {subtext && <p className="mt-1 text-xs text-slate-400">{subtext}</p>}
        </div>
        <div className={`rounded-lg border p-2.5 ${accentRing}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}
