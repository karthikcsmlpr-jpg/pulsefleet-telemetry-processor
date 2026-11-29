import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BatteryCharging,
  Fuel,
  Gauge,
  Navigation,
  Thermometer,
  Wind,
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { HealthGauge } from '../components/HealthGauge';
import { StatusBadge } from '../components/StatusBadge';
import { useFleet } from '../context/FleetContext';
import { apiRequest } from '../lib/api';
import type { AlertRecord, Ambulance, MaintenanceRecord, TelemetryRecord } from '../types';

interface VehicleDetailPayload extends Ambulance {
  telemetry: TelemetryRecord[];
  alerts: AlertRecord[];
  maintenanceRecords: MaintenanceRecord[];
}

export function VehicleDetailsPage() {
  const { vehicleId } = useParams<{ vehicleId?: string }>();
  const navigate = useNavigate();
  const { ambulances } = useFleet();

  const selectedVehicleId = vehicleId ?? ambulances[0]?.vehicleId ?? 'AMB-101';
  const [detail, setDetail] = useState<VehicleDetailPayload | null>(null);
  const [history, setHistory] = useState<TelemetryRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      apiRequest<{ ambulance: VehicleDetailPayload }>(`/ambulances/${selectedVehicleId}`),
      apiRequest<{ history: TelemetryRecord[] }>(`/telemetry/history/${selectedVehicleId}?limit=60`),
    ])
      .then(([ambRes, histRes]) => {
        if (!cancelled) {
          setDetail(ambRes.ambulance);
          setHistory(histRes.history);
        }
      })
      .catch(() => {
        if (!cancelled) setDetail(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedVehicleId]);

  // Append live telemetry updates from FleetContext into history chart smoothly
  const liveVehicle = ambulances.find((a) => a.vehicleId === selectedVehicleId);
  const latest = liveVehicle?.latestTelemetry ?? detail?.latestTelemetry ?? null;

  useEffect(() => {
    if (!latest) return;
    setHistory((prev) => {
      if (prev.some((p) => p.id === latest.id)) return prev;
      return [...prev.slice(-59), latest];
    });
  }, [latest]);

  const chartData = history.map((item) => ({
    time: new Date(item.recordedAt).toLocaleTimeString([], {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
    engineTemp: item.engineTemperature,
    batteryVoltage: item.batteryVoltage,
    speed: item.speed,
    fuelLevel: item.fuelLevel,
  }));

  const currentScore = liveVehicle?.healthScore ?? detail?.healthScore ?? 100;
  const tp = latest?.tirePressures;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/fleet"
            className="rounded-lg border border-slate-800 bg-[#0D1322] p-2 text-slate-300 hover:border-slate-700"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-mono text-xl font-semibold text-slate-100">{selectedVehicleId}</h1>
              {liveVehicle && <StatusBadge value={liveVehicle.status} />}
              {liveVehicle && <StatusBadge value={liveVehicle.currentMissionStatus} />}
            </div>
            <p className="text-xs text-slate-400">
              {detail ? `${detail.registrationNumber} · ${detail.model} · ${detail.baseStation}` : 'Loading vehicle profile...'}
            </p>
          </div>
        </div>

        <select
          value={selectedVehicleId}
          onChange={(e) => navigate(`/vehicles/${e.target.value}`)}
          className="rounded-lg border border-slate-700 bg-[#0D1322] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
        >
          {ambulances.map((a) => (
            <option key={a.id} value={a.vehicleId}>
              {a.vehicleId} ({a.registrationNumber})
            </option>
          ))}
        </select>
      </div>

      {loading && !detail ? (
        <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-8 text-center text-sm text-slate-400">
          Loading vehicle diagnostics...
        </div>
      ) : (
        <>
          {/* Live Telemetry Readouts + Health Gauge */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-6">
            <div className="flex flex-col items-center justify-center rounded-xl border border-slate-800 bg-[#0D1322] p-5">
              <HealthGauge score={currentScore} size={130} />
              <p className="mt-2 text-xs text-slate-400">Source: {latest?.sourcePipeline ?? 'N/A'}</p>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:col-span-5">
              <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-4">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Thermometer className="h-4 w-4 text-cyan-400" /> Engine Temp
                </div>
                <p
                  className={`mt-2 font-mono text-2xl font-semibold ${
                    (latest?.engineTemperature ?? 0) >= 108
                      ? 'text-red-400'
                      : (latest?.engineTemperature ?? 0) >= 98
                        ? 'text-amber-300'
                        : 'text-slate-100'
                  }`}
                >
                  {latest ? `${latest.engineTemperature.toFixed(1)} °C` : '--'}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">Nominal: 80–95 °C</p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-4">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <BatteryCharging className="h-4 w-4 text-emerald-400" /> Battery Voltage
                </div>
                <p
                  className={`mt-2 font-mono text-2xl font-semibold ${
                    (latest?.batteryVoltage ?? 14) <= 12.0 ? 'text-amber-300' : 'text-slate-100'
                  }`}
                >
                  {latest ? `${latest.batteryVoltage.toFixed(2)} V` : '--'}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">Min healthy: 12.2 V</p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-4">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Fuel className="h-4 w-4 text-amber-400" /> Fuel Level
                </div>
                <p
                  className={`mt-2 font-mono text-2xl font-semibold ${
                    (latest?.fuelLevel ?? 100) <= 20 ? 'text-amber-300' : 'text-slate-100'
                  }`}
                >
                  {latest ? `${latest.fuelLevel.toFixed(1)} %` : '--'}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">Reserve warning &lt; 20%</p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-4">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Wind className="h-4 w-4 text-cyan-400" /> Tire Pressure
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold text-slate-100">
                  {latest ? `${latest.tirePressure.toFixed(1)} PSI` : '--'}
                </p>
                {tp ? (
                  <p className="mt-1 font-mono text-[10px] text-slate-400">
                    FL {tp.frontLeft} · FR {tp.frontRight} · RL {tp.rearLeft} · RR {tp.rearRight}
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-slate-500">Nominal: 32–36 PSI</p>
                )}
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-4">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Gauge className="h-4 w-4 text-cyan-400" /> Vehicle Speed
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold text-slate-100">
                  {latest ? `${latest.speed.toFixed(1)} km/h` : '--'}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Heartbeat: {latest?.heartbeatStatus ?? '--'}
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-4">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Navigation className="h-4 w-4 text-emerald-400" /> GPS Telemetry
                </div>
                <div className="mt-2">
                  <StatusBadge value={latest?.gpsStatus ?? 'DISCONNECTED'} />
                </div>
                <p className="mt-2 font-mono text-[11px] text-slate-400">
                  {latest ? `${latest.latitude.toFixed(4)}, ${latest.longitude.toFixed(4)}` : '--'}
                </p>
              </div>
            </div>
          </div>

          {/* Historical Charts */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-5">
              <h2 className="mb-3 text-sm font-semibold text-slate-100">
                Engine Temperature &amp; Battery History
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                    <XAxis dataKey="time" stroke="#64748B" fontSize={11} />
                    <YAxis yAxisId="left" stroke="#06B6D4" fontSize={11} />
                    <YAxis yAxisId="right" orientation="right" stroke="#10B981" fontSize={11} domain={[10, 16]} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F172A',
                        borderColor: '#1E293B',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Legend />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="engineTemp"
                      name="Engine Temp (°C)"
                      stroke="#06B6D4"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="batteryVoltage"
                      name="Battery (V)"
                      stroke="#10B981"
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-5">
              <h2 className="mb-3 text-sm font-semibold text-slate-100">Speed &amp; Fuel Trend</h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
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
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="speed"
                      name="Speed (km/h)"
                      stroke="#38BDF8"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="fuelLevel"
                      name="Fuel (%)"
                      stroke="#F59E0B"
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Alerts & Maintenance History for Unit */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-5">
              <h2 className="mb-3 text-sm font-semibold text-slate-100">Recent Vehicle Alerts</h2>
              <div className="space-y-2.5">
                {detail?.alerts.length ? (
                  detail.alerts.slice(0, 6).map((al) => (
                    <div key={al.id} className="rounded-lg border border-slate-800 bg-[#070B14] p-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <StatusBadge value={al.severity} />
                          <span className="text-xs font-medium text-slate-200">{al.title}</span>
                        </div>
                        <StatusBadge value={al.status} />
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400">{al.message}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400">No alerts recorded for this ambulance.</p>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-5">
              <h2 className="mb-3 text-sm font-semibold text-slate-100">Maintenance Log</h2>
              <div className="space-y-2.5">
                {detail?.maintenanceRecords.length ? (
                  detail.maintenanceRecords.slice(0, 6).map((m) => (
                    <div key={m.id} className="rounded-lg border border-slate-800 bg-[#070B14] p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-slate-200">{m.title}</span>
                        <StatusBadge value={m.status} />
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {m.faultCode ? `Fault: ${m.faultCode} · ` : ''}
                        Scheduled: {new Date(m.scheduledDate).toLocaleDateString()}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400">No maintenance logs recorded.</p>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
