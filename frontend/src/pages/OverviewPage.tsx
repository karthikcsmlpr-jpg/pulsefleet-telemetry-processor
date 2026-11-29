import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertOctagon,
  HeartPulse,
  Radio,
  ShieldAlert,
  Truck,
  WifiOff,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { KpiCard } from '../components/KpiCard';
import { StatusBadge } from '../components/StatusBadge';
import { useFleet } from '../context/FleetContext';

export function OverviewPage() {
  const { ambulances, alerts, fleetStats, trendHistory, acknowledgeAlert } = useFleet();

  const activeAlerts = useMemo(
    () => alerts.filter((a) => a.status === 'ACTIVE' || a.status === 'ACKNOWLEDGED'),
    [alerts]
  );

  const healthBuckets = useMemo(() => {
    const buckets = [
      { range: '90-100', count: 0 },
      { range: '75-89', count: 0 },
      { range: '50-74', count: 0 },
      { range: '<50', count: 0 },
    ];
    for (const a of ambulances) {
      if (a.healthScore >= 90) buckets[0].count += 1;
      else if (a.healthScore >= 75) buckets[1].count += 1;
      else if (a.healthScore >= 50) buckets[2].count += 1;
      else buckets[3].count += 1;
    }
    return buckets;
  }, [ambulances]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-100">Fleet Command Overview</h1>
          <p className="text-sm text-slate-400">
            Real-time operational readiness, incident dispatch load, and telemetry health
          </p>
        </div>
        <Link
          to="/fleet"
          className="inline-flex items-center gap-2 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-2 text-xs font-medium text-cyan-300 hover:bg-cyan-500/20"
        >
          <Radio className="h-3.5 w-3.5" />
          Open Live Map
        </Link>
      </div>

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <KpiCard
          label="Total Ambulances"
          value={fleetStats?.totalAmbulances ?? ambulances.length}
          subtext="Registered units"
          icon={Truck}
          accent="cyan"
        />
        <KpiCard
          label="Active Vehicles"
          value={fleetStats?.activeVehicles ?? 0}
          subtext={`${fleetStats?.dispatchedVehicles ?? 0} on mission`}
          icon={Activity}
          accent="emerald"
        />
        <KpiCard
          label="Offline Vehicles"
          value={fleetStats?.offlineVehicles ?? 0}
          subtext={`${fleetStats?.maintenanceVehicles ?? 0} in maintenance`}
          icon={WifiOff}
          accent={(fleetStats?.offlineVehicles ?? 0) > 0 ? 'red' : 'slate'}
        />
        <KpiCard
          label="Active Emergencies"
          value={fleetStats?.activeEmergencies ?? 0}
          subtext="En-route / Transport"
          icon={ShieldAlert}
          accent="amber"
        />
        <KpiCard
          label="Critical Alerts"
          value={fleetStats?.criticalAlerts ?? 0}
          subtext={`${fleetStats?.activeAlerts ?? activeAlerts.length} open total`}
          icon={AlertOctagon}
          accent={(fleetStats?.criticalAlerts ?? 0) > 0 ? 'red' : 'emerald'}
        />
        <KpiCard
          label="Fleet Health Score"
          value={`${fleetStats?.fleetHealthScore ?? 100}%`}
          subtext="Weighted diagnostic index"
          icon={HeartPulse}
          accent={(fleetStats?.fleetHealthScore ?? 100) >= 85 ? 'emerald' : 'amber'}
        />
      </div>

      {/* Live Telemetry Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-800/90 bg-[#0D1322] p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">Live Fleet Telemetry Trend</h2>
              <p className="text-xs text-slate-400">
                Average engine temperature (°C) &amp; speed (km/h) across streaming vehicles
              </p>
            </div>
            <span className="font-mono text-xs text-cyan-400">Live Window</span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendHistory}>
                <defs>
                  <linearGradient id="tempFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#06B6D4" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="speedFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="time" stroke="#64748B" fontSize={11} />
                <YAxis stroke="#64748B" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    borderColor: '#1E293B',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="avgTemp"
                  name="Avg Engine Temp (°C)"
                  stroke="#06B6D4"
                  strokeWidth={2}
                  fill="url(#tempFill)"
                />
                <Area
                  type="monotone"
                  dataKey="avgSpeed"
                  name="Avg Speed (km/h)"
                  stroke="#10B981"
                  strokeWidth={2}
                  fill="url(#speedFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#0D1322] p-5">
          <h2 className="text-sm font-semibold text-slate-100">Vehicle Health Distribution</h2>
          <p className="mb-4 text-xs text-slate-400">Fleet units grouped by diagnostic score</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={healthBuckets}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="range" stroke="#64748B" fontSize={11} />
                <YAxis stroke="#64748B" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    borderColor: '#1E293B',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Units" fill="#06B6D4" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Split: Active Alerts + Fleet Readiness Table */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <div className="rounded-xl border border-slate-800/90 bg-[#0D1322] p-5 xl:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-100">Active Incident Alerts</h2>
            <Link to="/alerts" className="text-xs text-cyan-400 hover:underline">
              View all
            </Link>
          </div>
          <div className="space-y-3">
            {activeAlerts.length === 0 ? (
              <div className="rounded-lg border border-slate-800 bg-[#070B14] p-6 text-center text-xs text-slate-400">
                No active anomalies detected across the fleet.
              </div>
            ) : (
              activeAlerts.slice(0, 5).map((alert) => (
                <div
                  key={alert.id}
                  className="rounded-lg border border-slate-800 bg-[#070B14] p-3 transition-colors hover:border-slate-700"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <StatusBadge value={alert.severity} />
                        <Link
                          to={`/vehicles/${alert.vehicleId}`}
                          className="font-mono text-xs font-semibold text-cyan-300 hover:underline"
                        >
                          {alert.vehicleId}
                        </Link>
                        {alert.occurrenceCount > 1 && (
                          <span className="font-mono text-[10px] text-slate-400">
                            ×{alert.occurrenceCount}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs font-medium text-slate-200">{alert.title}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">{alert.message}</p>
                    </div>
                    {alert.status === 'ACTIVE' && (
                      <button
                        type="button"
                        onClick={() => void acknowledgeAlert(alert.id)}
                        className="shrink-0 rounded border border-slate-700 px-2 py-1 text-[11px] font-medium text-slate-300 hover:border-cyan-500/40 hover:text-cyan-300"
                      >
                        Ack
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#0D1322] p-5 xl:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-100">Fleet Telemetry Snapshot</h2>
            <Link to="/fleet" className="text-xs text-cyan-400 hover:underline">
              Inspect all {ambulances.length} units
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="pb-2.5 pr-3">Vehicle</th>
                  <th className="pb-2.5 pr-3">Status</th>
                  <th className="pb-2.5 pr-3">Mission</th>
                  <th className="pb-2.5 pr-3">Speed</th>
                  <th className="pb-2.5 pr-3">Engine</th>
                  <th className="pb-2.5 pr-3">Fuel</th>
                  <th className="pb-2.5 text-right">Health</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {ambulances.slice(0, 8).map((amb) => {
                  const tel = amb.latestTelemetry;
                  return (
                    <tr key={amb.id} className="hover:bg-slate-800/30">
                      <td className="py-2.5 pr-3">
                        <Link
                          to={`/vehicles/${amb.vehicleId}`}
                          className="font-mono font-semibold text-cyan-300 hover:underline"
                        >
                          {amb.vehicleId}
                        </Link>
                        <div className="text-[11px] text-slate-500">{amb.registrationNumber}</div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <StatusBadge value={amb.status} />
                      </td>
                      <td className="py-2.5 pr-3">
                        <StatusBadge value={amb.currentMissionStatus} />
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-slate-200">
                        {tel ? `${tel.speed.toFixed(0)} km/h` : '--'}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-slate-200">
                        <span
                          className={
                            tel && tel.engineTemperature >= 108
                              ? 'text-red-400'
                              : tel && tel.engineTemperature >= 98
                                ? 'text-amber-300'
                                : 'text-slate-200'
                          }
                        >
                          {tel ? `${tel.engineTemperature.toFixed(1)}°C` : '--'}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-slate-200">
                        {tel ? `${tel.fuelLevel.toFixed(0)}%` : '--'}
                      </td>
                      <td className="py-2.5 text-right font-mono font-semibold">
                        <span
                          className={
                            amb.healthScore >= 85
                              ? 'text-emerald-400'
                              : amb.healthScore >= 65
                                ? 'text-amber-300'
                                : 'text-red-400'
                          }
                        >
                          {amb.healthScore.toFixed(0)}%
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
