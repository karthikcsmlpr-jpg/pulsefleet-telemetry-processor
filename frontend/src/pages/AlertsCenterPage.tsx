import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Search, ShieldCheck } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { useFleet } from '../context/FleetContext';

export function AlertsCenterPage() {
  const { alerts, acknowledgeAlert, resolveAlert } = useFleet();
  const [view, setView] = useState<'active' | 'history'>('active');
  const [severityFilter, setSeverityFilter] = useState<'ALL' | 'CRITICAL' | 'WARNING' | 'INFO'>('ALL');
  const [search, setSearch] = useState('');
  const [ackNotes, setAckNotes] = useState<Record<string, string>>({});

  const filtered = useMemo(() => {
    return alerts.filter((alert) => {
      if (view === 'active' && alert.status === 'RESOLVED') return false;
      if (view === 'history' && alert.status !== 'RESOLVED') return false;
      if (severityFilter !== 'ALL' && alert.severity !== severityFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          alert.vehicleId.toLowerCase().includes(q) ||
          alert.title.toLowerCase().includes(q) ||
          alert.message.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [alerts, view, severityFilter, search]);

  const counts = useMemo(() => {
    const open = alerts.filter((a) => a.status !== 'RESOLVED');
    return {
      open: open.length,
      critical: open.filter((a) => a.severity === 'CRITICAL').length,
      warning: open.filter((a) => a.severity === 'WARNING').length,
      resolved: alerts.filter((a) => a.status === 'RESOLVED').length,
    };
  }, [alerts]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-100">Alerts Center</h1>
          <p className="text-sm text-slate-400">
            Deduplicated rule-engine &amp; Condense pipeline anomaly tracking with operator acknowledgement
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 font-mono text-red-400">
            {counts.critical} Critical
          </span>
          <span className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 font-mono text-amber-300">
            {counts.warning} Warning
          </span>
          <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 font-mono text-emerald-400">
            {counts.resolved} Resolved
          </span>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0D1322] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-slate-800 bg-[#070B14] p-0.5">
            <button
              type="button"
              onClick={() => setView('active')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                view === 'active' ? 'bg-slate-800 text-cyan-300' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Active &amp; Ack ({counts.open})
            </button>
            <button
              type="button"
              onClick={() => setView('history')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                view === 'history' ? 'bg-slate-800 text-cyan-300' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Resolved History ({counts.resolved})
            </button>
          </div>

          <div className="flex gap-1">
            {(['ALL', 'CRITICAL', 'WARNING', 'INFO'] as const).map((sev) => (
              <button
                key={sev}
                type="button"
                onClick={() => setSeverityFilter(sev)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                  severityFilter === sev
                    ? 'border border-cyan-500/30 bg-cyan-500/15 text-cyan-300'
                    : 'border border-transparent text-slate-400 hover:bg-slate-800'
                }`}
              >
                {sev}
              </button>
            ))}
          </div>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter vehicle or alert..."
            className="w-full rounded-lg border border-slate-700 bg-[#070B14] py-1.5 pl-8 pr-3 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Alert List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-10 text-center text-sm text-slate-400">
            No matching alerts in this view.
          </div>
        ) : (
          filtered.map((alert) => (
            <div
              key={alert.id}
              className="rounded-xl border border-slate-800 bg-[#0D1322] p-4 transition-colors hover:border-slate-700"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge value={alert.severity} />
                    <StatusBadge value={alert.status} />
                    <Link
                      to={`/vehicles/${alert.vehicleId}`}
                      className="font-mono text-sm font-semibold text-cyan-300 hover:underline"
                    >
                      {alert.vehicleId}
                    </Link>
                    {alert.ambulance?.registrationNumber && (
                      <span className="font-mono text-xs text-slate-400">
                        ({alert.ambulance.registrationNumber})
                      </span>
                    )}
                    <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-slate-300">
                      {alert.source}
                    </span>
                    {alert.occurrenceCount > 1 && (
                      <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-cyan-300">
                        Deduplicated ×{alert.occurrenceCount}
                      </span>
                    )}
                  </div>

                  <h3 className="text-sm font-semibold text-slate-100">{alert.title}</h3>
                  <p className="text-xs text-slate-300">{alert.message}</p>

                  <div className="flex flex-wrap gap-4 pt-1 font-mono text-[11px] text-slate-400">
                    <span>First: {new Date(alert.firstTriggeredAt).toLocaleString()}</span>
                    <span>Last: {new Date(alert.lastTriggeredAt).toLocaleString()}</span>
                    {alert.metricValue !== null && (
                      <span>
                        Reading: {alert.metricValue} (Threshold: {alert.thresholdValue ?? '--'})
                      </span>
                    )}
                    {alert.acknowledgedAt && (
                      <span className="text-amber-300">
                        Acked by {alert.acknowledgedBy?.name ?? 'Operator'} at{' '}
                        {new Date(alert.acknowledgedAt).toLocaleTimeString()}
                        {alert.acknowledgedNote ? ` — "${alert.acknowledgedNote}"` : ''}
                      </span>
                    )}
                    {alert.resolvedAt && (
                      <span className="text-emerald-400">
                        Resolved at {new Date(alert.resolvedAt).toLocaleTimeString()}
                      </span>
                    )}
                  </div>
                </div>

                {alert.status !== 'RESOLVED' && (
                  <div className="flex flex-col items-end gap-2 sm:flex-row sm:items-center">
                    {alert.status === 'ACTIVE' && (
                      <div className="flex items-center gap-2">
                        <input
                          value={ackNotes[alert.id] ?? ''}
                          onChange={(e) =>
                            setAckNotes((prev) => ({ ...prev, [alert.id]: e.target.value }))
                          }
                          placeholder="Optional ack note..."
                          className="w-44 rounded-lg border border-slate-700 bg-[#070B14] px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => void acknowledgeAlert(alert.id, ackNotes[alert.id])}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/20"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Acknowledge
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => void resolveAlert(alert.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Resolve
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
