import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Clock, Play, Plus, Wrench } from 'lucide-react';
import { CreateMaintenanceModal } from '../components/CreateMaintenanceModal';
import { KpiCard } from '../components/KpiCard';
import { StatusBadge } from '../components/StatusBadge';
import { useFleet } from '../context/FleetContext';

export function MaintenancePage() {
  const { maintenanceRecords, updateMaintenanceStatus } = useFleet();
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'SCHEDULED' | 'IN_PROGRESS' | 'OVERDUE' | 'COMPLETED'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  const summary = useMemo(() => {
    return {
      scheduled: maintenanceRecords.filter((r) => r.status === 'SCHEDULED').length,
      inProgress: maintenanceRecords.filter((r) => r.status === 'IN_PROGRESS').length,
      overdue: maintenanceRecords.filter((r) => r.status === 'OVERDUE').length,
      completed: maintenanceRecords.filter((r) => r.status === 'COMPLETED').length,
    };
  }, [maintenanceRecords]);

  const filtered = useMemo(() => {
    if (statusFilter === 'ALL') return maintenanceRecords;
    return maintenanceRecords.filter((r) => r.status === statusFilter);
  }, [maintenanceRecords, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-100">Fleet Maintenance</h1>
          <p className="text-sm text-slate-400">
            Preventive service schedules, diagnostic fault codes, and repair history
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
        >
          <Plus className="h-4 w-4" />
          Schedule Maintenance
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Scheduled" value={summary.scheduled} icon={Clock} accent="cyan" />
        <KpiCard label="In Progress" value={summary.inProgress} icon={Wrench} accent="amber" />
        <KpiCard label="Overdue" value={summary.overdue} icon={AlertCircle} accent={summary.overdue > 0 ? 'red' : 'slate'} />
        <KpiCard label="Completed" value={summary.completed} icon={CheckCircle2} accent="emerald" />
      </div>

      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-800 bg-[#0D1322] p-3">
        {(['ALL', 'SCHEDULED', 'IN_PROGRESS', 'OVERDUE', 'COMPLETED'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setStatusFilter(tab)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
              statusFilter === tab
                ? 'border border-cyan-500/30 bg-cyan-500/15 text-cyan-300'
                : 'border border-transparent text-slate-400 hover:bg-slate-800'
            }`}
          >
            {tab.replace('_', ' ')}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#0D1322]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-[#0A101E] text-[11px] uppercase tracking-wider text-slate-400">
                <th className="px-4 py-3">Vehicle</th>
                <th className="px-4 py-3">Work Order &amp; Fault Info</th>
                <th className="px-4 py-3">Type / Priority</th>
                <th className="px-4 py-3">Technician</th>
                <th className="px-4 py-3">Scheduled</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-3.5 align-top">
                    {rec.ambulance ? (
                      <Link
                        to={`/vehicles/${rec.ambulance.vehicleId}`}
                        className="font-mono font-semibold text-cyan-300 hover:underline"
                      >
                        {rec.ambulance.vehicleId}
                      </Link>
                    ) : (
                      '--'
                    )}
                    <div className="text-[11px] text-slate-500">{rec.ambulance?.registrationNumber}</div>
                  </td>
                  <td className="max-w-md px-4 py-3.5 align-top">
                    <div className="font-medium text-slate-100">{rec.title}</div>
                    {rec.faultCode && (
                      <div className="mt-1 font-mono text-[11px] text-amber-300">
                        Code: {rec.faultCode}
                      </div>
                    )}
                    {rec.faultDescription && (
                      <div className="mt-0.5 text-[11px] text-slate-400">{rec.faultDescription}</div>
                    )}
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <div className="space-y-1">
                      <div>
                        <StatusBadge value={rec.maintenanceType} />
                      </div>
                      <div>
                        <StatusBadge value={rec.priority} />
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 align-top text-slate-300">
                    {rec.technicianName || 'Unassigned'}
                    {rec.odometerKm && (
                      <div className="font-mono text-[11px] text-slate-500">
                        {rec.odometerKm.toLocaleString()} km
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3.5 align-top font-mono text-slate-300">
                    {new Date(rec.scheduledDate).toLocaleDateString()}
                    {rec.completedDate && (
                      <div className="text-[10px] text-emerald-400">
                        Done: {new Date(rec.completedDate).toLocaleDateString()}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <StatusBadge value={rec.status} />
                  </td>
                  <td className="px-4 py-3.5 text-right align-top">
                    <div className="flex justify-end gap-2">
                      {(rec.status === 'SCHEDULED' || rec.status === 'OVERDUE') && (
                        <button
                          type="button"
                          onClick={() => void updateMaintenanceStatus(rec.id, 'IN_PROGRESS')}
                          className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-300 hover:bg-amber-500/20"
                        >
                          <Play className="h-3 w-3" /> Start
                        </button>
                      )}
                      {rec.status !== 'COMPLETED' && (
                        <button
                          type="button"
                          onClick={() => void updateMaintenanceStatus(rec.id, 'COMPLETED')}
                          className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20"
                        >
                          <CheckCircle2 className="h-3 w-3" /> Complete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <CreateMaintenanceModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}
