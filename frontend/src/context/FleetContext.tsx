import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { apiRequest, SOCKET_URL } from '../lib/api';
import type {
  AlertRecord,
  Ambulance,
  FleetStats,
  MaintenanceRecord,
  SystemHealth,
  TelemetryRecord,
} from '../types';
import { useAuth } from './AuthContext';

export interface FleetTrendPoint {
  time: string;
  avgTemp: number;
  avgSpeed: number;
  avgBattery: number;
  avgHealth: number;
}

interface FleetContextValue {
  ambulances: Ambulance[];
  alerts: AlertRecord[];
  maintenanceRecords: MaintenanceRecord[];
  fleetStats: FleetStats | null;
  systemHealth: SystemHealth | null;
  trendHistory: FleetTrendPoint[];
  socketConnected: boolean;
  loading: boolean;
  error: string | null;
  refreshAll: () => Promise<void>;
  acknowledgeAlert: (id: string, note?: string) => Promise<void>;
  resolveAlert: (id: string) => Promise<void>;
  registerAmbulance: (payload: {
    vehicleId: string;
    registrationNumber: string;
    model: string;
    baseStation: string;
  }) => Promise<void>;
  createMaintenance: (payload: Record<string, unknown>) => Promise<void>;
  updateMaintenanceStatus: (id: string, status: string) => Promise<void>;
}

const FleetContext = createContext<FleetContextValue | null>(null);

function computeTrendPoint(list: Ambulance[]): FleetTrendPoint {
  const withTel = list.filter((a) => a.latestTelemetry);
  const count = withTel.length || 1;
  const avgTemp =
    withTel.reduce((acc, a) => acc + (a.latestTelemetry?.engineTemperature ?? 86), 0) / count;
  const avgSpeed = withTel.reduce((acc, a) => acc + (a.latestTelemetry?.speed ?? 0), 0) / count;
  const avgBattery =
    withTel.reduce((acc, a) => acc + (a.latestTelemetry?.batteryVoltage ?? 13.5), 0) / count;
  const avgHealth = list.length
    ? list.reduce((acc, a) => acc + a.healthScore, 0) / list.length
    : 100;

  return {
    time: new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    avgTemp: Math.round(avgTemp * 10) / 10,
    avgSpeed: Math.round(avgSpeed * 10) / 10,
    avgBattery: Math.round(avgBattery * 100) / 100,
    avgHealth: Math.round(avgHealth * 10) / 10,
  };
}

export function FleetProvider({ children }: { children: React.ReactNode }) {
  const { token } = useAuth();
  const [ambulances, setAmbulances] = useState<Ambulance[]>([]);
  const [alerts, setAlerts] = useState<AlertRecord[]>([]);
  const [maintenanceRecords, setMaintenanceRecords] = useState<MaintenanceRecord[]>([]);
  const [fleetStats, setFleetStats] = useState<FleetStats | null>(null);
  const [systemHealth, setSystemHealth] = useState<SystemHealth | null>(null);
  const [trendHistory, setTrendHistory] = useState<FleetTrendPoint[]>([]);
  const [socketConnected, setSocketConnected] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const [ambRes, alertRes, maintRes, statsRes, healthRes] = await Promise.all([
        apiRequest<{ ambulances: Ambulance[] }>('/ambulances'),
        apiRequest<{ alerts: AlertRecord[] }>('/alerts?limit=150'),
        apiRequest<{ records: MaintenanceRecord[] }>('/maintenance'),
        apiRequest<FleetStats>('/stats/fleet'),
        apiRequest<SystemHealth>('/system/health').catch(() => null),
      ]);
      setAmbulances(ambRes.ambulances);
      setAlerts(alertRes.alerts);
      setMaintenanceRecords(maintRes.records);
      setFleetStats(statsRes);
      if (healthRes) setSystemHealth(healthRes);
      setTrendHistory((prev) => [...prev.slice(-24), computeTrendPoint(ambRes.ambulances)]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load fleet data');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!token) return;
    void refreshAll();
  }, [token, refreshAll]);

  useEffect(() => {
    if (ambulances.length === 0) return;
    setTrendHistory((hist) => {
      const point = computeTrendPoint(ambulances);
      const last = hist[hist.length - 1];
      if (last && last.time === point.time) return hist;
      return [...hist.slice(-29), point];
    });
  }, [ambulances]);

  // Periodically refresh system health so latency & pipeline metrics stay accurate even when idle
  useEffect(() => {
    const fetchHealth = () => {
      apiRequest<SystemHealth>('/system/health')
        .then(setSystemHealth)
        .catch(() => {});
    };
    fetchHealth();
    const timer = setInterval(fetchHealth, 10000);
    return () => clearInterval(timer);
  }, []);

  // Socket.IO live streaming listener
  useEffect(() => {
    if (!token) return;

    const socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });

    socket.on('connect', () => setSocketConnected(true));
    socket.on('disconnect', () => setSocketConnected(false));

    socket.on(
      'telemetry:update',
      (payload: TelemetryRecord & { ambulanceStatus?: Ambulance['status'] }) => {
        setAmbulances((prev) => {
          const idx = prev.findIndex((a) => a.vehicleId === payload.vehicleId);
          let next: Ambulance[];
          if (idx === -1) {
            next = [
              ...prev,
              {
                id: payload.ambulanceId,
                vehicleId: payload.vehicleId,
                registrationNumber: payload.registrationNumber,
                model: 'Fleet Telemetry Unit',
                baseStation: 'Active Stream',
                status: payload.ambulanceStatus ?? 'ACTIVE',
                currentMissionStatus: payload.missionStatus,
                healthScore: payload.healthScore,
                lastLatitude: payload.latitude,
                lastLongitude: payload.longitude,
                lastSpeed: payload.speed,
                lastHeartbeatAt: payload.recordedAt,
                latestTelemetry: payload,
              },
            ];
          } else {
            next = prev.map((a) =>
              a.vehicleId === payload.vehicleId
                ? {
                    ...a,
                    status: payload.ambulanceStatus ?? a.status,
                    currentMissionStatus: payload.missionStatus,
                    healthScore: payload.healthScore,
                    lastLatitude: payload.latitude,
                    lastLongitude: payload.longitude,
                    lastSpeed: payload.speed,
                    lastHeartbeatAt: payload.recordedAt,
                    latestTelemetry: payload,
                  }
                : a
            );
          }
          return next;
        });
      }
    );

    socket.on('alert:created', (alert: AlertRecord) => {
      setAlerts((prev) => [alert, ...prev.filter((a) => a.id !== alert.id)].slice(0, 150));
    });

    socket.on('alert:updated', (alert: AlertRecord) => {
      setAlerts((prev) => {
        const exists = prev.some((a) => a.id === alert.id);
        return exists ? prev.map((a) => (a.id === alert.id ? alert : a)) : [alert, ...prev];
      });
    });

    socket.on('alert:resolved', (alert: AlertRecord) => {
      setAlerts((prev) => prev.map((a) => (a.id === alert.id ? alert : a)));
    });

    socket.on('fleet:stats', (stats: FleetStats) => {
      setFleetStats(stats);
    });

    socket.on(
      'system:status',
      (data: { pipeline: SystemHealth['kafka'] & Record<string, unknown>; ingestion: SystemHealth['ingestion'] }) => {
        setSystemHealth((prev) => {
          if (!prev) return prev;
          const pipelineObj = data.pipeline as unknown as {
            kafka: SystemHealth['kafka'];
            condense: SystemHealth['condense'];
          };
          return {
            ...prev,
            kafka: pipelineObj.kafka ?? prev.kafka,
            condense: pipelineObj.condense ?? prev.condense,
            ingestion: data.ingestion ?? prev.ingestion,
          };
        });
      }
    );

    return () => {
      socket.disconnect();
    };
  }, [token]);

  const acknowledgeAlert = useCallback(async (id: string, note?: string) => {
    const res = await apiRequest<{ alert: AlertRecord }>(`/alerts/${id}/acknowledge`, {
      method: 'POST',
      body: JSON.stringify({ note }),
    });
    setAlerts((prev) => prev.map((a) => (a.id === id ? res.alert : a)));
  }, []);

  const resolveAlert = useCallback(async (id: string) => {
    const res = await apiRequest<{ alert: AlertRecord }>(`/alerts/${id}/resolve`, {
      method: 'POST',
    });
    setAlerts((prev) => prev.map((a) => (a.id === id ? res.alert : a)));
  }, []);

  const registerAmbulance = useCallback(
    async (payload: {
      vehicleId: string;
      registrationNumber: string;
      model: string;
      baseStation: string;
    }) => {
      await apiRequest('/ambulances', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      await refreshAll();
    },
    [refreshAll]
  );

  const createMaintenance = useCallback(
    async (payload: Record<string, unknown>) => {
      await apiRequest('/maintenance', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      await refreshAll();
    },
    [refreshAll]
  );

  const updateMaintenanceStatus = useCallback(
    async (id: string, status: string) => {
      await apiRequest(`/maintenance/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await refreshAll();
    },
    [refreshAll]
  );

  return (
    <FleetContext.Provider
      value={{
        ambulances,
        alerts,
        maintenanceRecords,
        fleetStats,
        systemHealth,
        trendHistory,
        socketConnected,
        loading,
        error,
        refreshAll,
        acknowledgeAlert,
        resolveAlert,
        registerAmbulance,
        createMaintenance,
        updateMaintenanceStatus,
      }}
    >
      {children}
    </FleetContext.Provider>
  );
}

export function useFleet() {
  const ctx = useContext(FleetContext);
  if (!ctx) throw new Error('useFleet must be used inside FleetProvider');
  return ctx;
}
