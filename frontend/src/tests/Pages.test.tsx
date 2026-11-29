import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { AlertRecord, Ambulance, FleetStats, MaintenanceRecord, SystemHealth } from '../types';

const mockAcknowledge = vi.fn().mockResolvedValue(undefined);
const mockResolve = vi.fn().mockResolvedValue(undefined);
const mockUpdateMaint = vi.fn().mockResolvedValue(undefined);
const mockRefresh = vi.fn().mockResolvedValue(undefined);

const sampleAmbulance: Ambulance = {
  id: 'amb-uuid-1',
  vehicleId: 'AMB-101',
  registrationNumber: 'KA-01-EM-1001',
  model: 'Force Traveller ALS Type-D',
  baseStation: 'Koramangala Trauma Hub',
  status: 'DISPATCHED',
  currentMissionStatus: 'EN_ROUTE',
  healthScore: 95,
  lastLatitude: 12.9352,
  lastLongitude: 77.6245,
  lastSpeed: 64,
  lastHeartbeatAt: new Date().toISOString(),
  latestTelemetry: {
    id: 'tel-1',
    ambulanceId: 'amb-uuid-1',
    vehicleId: 'AMB-101',
    registrationNumber: 'KA-01-EM-1001',
    latitude: 12.9352,
    longitude: 77.6245,
    speed: 64,
    engineTemperature: 89.2,
    batteryVoltage: 13.7,
    fuelLevel: 76,
    tirePressure: 34.5,
    tirePressures: { frontLeft: 34.5, frontRight: 34.6, rearLeft: 34.4, rearRight: 34.5 },
    heartbeatStatus: 'HEALTHY',
    gpsStatus: 'CONNECTED',
    missionStatus: 'EN_ROUTE',
    healthScore: 95,
    sourcePipeline: 'local-simulation',
    recordedAt: new Date().toISOString(),
    ingestedAt: new Date().toISOString(),
  },
};

const sampleAlert: AlertRecord = {
  id: 'alert-1',
  ambulanceId: 'amb-uuid-1',
  vehicleId: 'AMB-101',
  alertType: 'ENGINE_OVERHEAT',
  severity: 'CRITICAL',
  title: 'Engine Overheating Detected',
  message: 'Engine coolant reached 110.2°C',
  metricName: 'engineTemperature',
  metricValue: 110.2,
  thresholdValue: 108,
  status: 'ACTIVE',
  dedupeKey: 'AMB-101:ENGINE_OVERHEAT',
  source: 'ALERT_ENGINE',
  occurrenceCount: 2,
  firstTriggeredAt: new Date().toISOString(),
  lastTriggeredAt: new Date().toISOString(),
  acknowledgedAt: null,
  acknowledgedNote: null,
  resolvedAt: null,
  ambulance: { vehicleId: 'AMB-101', registrationNumber: 'KA-01-EM-1001' },
};

const sampleMaint: MaintenanceRecord = {
  id: 'maint-1',
  ambulanceId: 'amb-uuid-1',
  title: 'Cooling System Pressure Test',
  maintenanceType: 'EMERGENCY_REPAIR',
  faultCode: 'DTC-P0128',
  faultDescription: 'Thermostat check',
  status: 'SCHEDULED',
  priority: 'CRITICAL',
  scheduledDate: new Date().toISOString(),
  completedDate: null,
  odometerKm: 52000,
  technicianName: 'R. Karthik',
  costEstimate: 5000,
  notes: null,
  ambulance: { id: 'amb-uuid-1', vehicleId: 'AMB-101', registrationNumber: 'KA-01-EM-1001', model: 'Force Traveller' },
};

const sampleStats: FleetStats = {
  totalAmbulances: 12,
  activeVehicles: 11,
  dispatchedVehicles: 6,
  maintenanceVehicles: 1,
  offlineVehicles: 0,
  activeEmergencies: 5,
  activeAlerts: 1,
  criticalAlerts: 1,
  warningAlerts: 0,
  fleetHealthScore: 92.5,
  missionBreakdown: { EN_ROUTE: 5, IDLE: 7 },
  timestamp: new Date().toISOString(),
};

const sampleHealth: SystemHealth = {
  status: 'healthy',
  service: 'pulsefleet-backend',
  environment: 'development',
  uptimeSeconds: 120,
  timestamp: new Date().toISOString(),
  telemetryMode: 'local-simulation',
  database: { provider: 'postgresql', connected: true, latencyMs: 4 },
  kafka: {
    enabled: false,
    connected: false,
    brokers: ['localhost:9092'],
    inputTopic: 'pulsefleet.telemetry.raw',
    outputTopic: 'pulsefleet.telemetry.processed',
    alertsTopic: 'pulsefleet.alerts.events',
    groupId: 'pulsefleet-backend-consumer',
    securityProtocol: 'PLAINTEXT',
    lastError: 'Disabled because TELEMETRY_MODE=local-simulation',
    lastHeartbeatAt: null,
  },
  condense: {
    workspaceName: 'pulsefleet-dev',
    pipelineName: 'ambulance-telemetry-pipeline',
    ingestMode: 'kafka-output',
    status: 'local_simulation_mode_disabled',
    lastCondenseEventAt: null,
    eventsFromCondense: 0,
  },
  ingestion: {
    totalEventsIngested: 120,
    validationFailures: 0,
    deduplicatedAlertsCount: 4,
    lastTelemetryAt: new Date().toISOString(),
    lastSourcePipeline: 'local-simulation',
    eventsLastMinute: 48,
  },
  thresholds: { engineTempCriticalC: 108 },
};

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1', email: 'dispatcher@pulsefleet.dev', name: 'Lead Dispatcher', role: 'DISPATCHER' },
    token: 'test-token',
    loading: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
  }),
}));

vi.mock('../context/FleetContext', () => ({
  useFleet: () => ({
    ambulances: [sampleAmbulance],
    alerts: [sampleAlert],
    maintenanceRecords: [sampleMaint],
    fleetStats: sampleStats,
    systemHealth: sampleHealth,
    trendHistory: [{ time: '15:50:00', avgTemp: 89.2, avgSpeed: 64, avgBattery: 13.7, avgHealth: 95 }],
    socketConnected: true,
    loading: false,
    error: null,
    refreshAll: mockRefresh,
    acknowledgeAlert: mockAcknowledge,
    resolveAlert: mockResolve,
    registerAmbulance: vi.fn(),
    createMaintenance: vi.fn(),
    updateMaintenanceStatus: mockUpdateMaint,
  }),
}));

// Stub Leaflet map for jsdom where canvas/tile rendering is unavailable
vi.mock('leaflet', () => ({
  default: {
    map: () => ({ remove: vi.fn() }),
    tileLayer: () => ({ addTo: vi.fn() }),
    layerGroup: () => ({ addTo: () => ({ clearLayers: vi.fn() }), clearLayers: vi.fn() }),
    divIcon: () => ({}),
    marker: () => ({ bindPopup: vi.fn(), on: vi.fn(), addTo: vi.fn() }),
  },
}));

vi.mock('../lib/api', async () => {
  const actual = await vi.importActual<typeof import('../lib/api')>('../lib/api');
  return {
    ...actual,
    apiRequest: vi.fn(async (endpoint: string) => {
      if (endpoint.startsWith('/ambulances/')) {
        return { ambulance: { ...sampleAmbulance, telemetry: [sampleAmbulance.latestTelemetry], alerts: [sampleAlert], maintenanceRecords: [sampleMaint] } };
      }
      if (endpoint.startsWith('/telemetry/history/')) {
        return { history: [sampleAmbulance.latestTelemetry] };
      }
      return {};
    }),
  };
});

import { Layout } from '../components/Layout';
import { AlertsCenterPage } from '../pages/AlertsCenterPage';
import { LiveFleetPage } from '../pages/LiveFleetPage';
import { LoginPage } from '../pages/LoginPage';
import { MaintenancePage } from '../pages/MaintenancePage';
import { OverviewPage } from '../pages/OverviewPage';
import { SystemMonitoringPage } from '../pages/SystemMonitoringPage';
import { VehicleDetailsPage } from '../pages/VehicleDetailsPage';

// Ensure ResizeObserver exists in jsdom for Recharts ResponsiveContainer
globalThis.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

describe('PulseFleet Dashboard Pages', () => {
  it('renders LoginPage and switches between Sign In and Register Operator tabs', () => {
    render(<LoginPage />);
    expect(screen.getByText('PulseFleet Operations')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Register Operator'));
    expect(screen.getByPlaceholderText('Command Operator')).toBeInTheDocument();
  });

  it('renders Layout with DEV MODE local simulation badge and OverviewPage KPIs', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Layout>
          <OverviewPage />
        </Layout>
      </MemoryRouter>
    );
    expect(screen.getByText(/DEV MODE: LOCAL SIMULATION/i)).toBeInTheDocument();
    expect(screen.getByText('Fleet Command Overview')).toBeInTheDocument();
    expect(screen.getByText('92.5%')).toBeInTheDocument();
  });

  it('renders LiveFleetPage roster and opens Register Ambulance modal', () => {
    render(
      <MemoryRouter>
        <LiveFleetPage />
      </MemoryRouter>
    );
    expect(screen.getByText('Live Fleet Map')).toBeInTheDocument();
    expect(screen.getByText('AMB-101')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Register Ambulance'));
    expect(screen.getByText('Register Ambulance Unit')).toBeInTheDocument();
  });

  it('renders VehicleDetailsPage diagnostics and 4-wheel tire breakdown', async () => {
    render(
      <MemoryRouter initialEntries={['/vehicles/AMB-101']}>
        <Routes>
          <Route path="/vehicles/:vehicleId" element={<VehicleDetailsPage />} />
        </Routes>
      </MemoryRouter>
    );
    expect(await screen.findByText(/89.2 °C/)).toBeInTheDocument();
    expect(screen.getByText(/FL 34.5/)).toBeInTheDocument();
  });

  it('renders AlertsCenterPage and invokes alert acknowledgement', () => {
    render(
      <MemoryRouter>
        <AlertsCenterPage />
      </MemoryRouter>
    );
    expect(screen.getByText('Engine Overheating Detected')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Acknowledge'));
    expect(mockAcknowledge).toHaveBeenCalledWith('alert-1', undefined);
  });

  it('renders MaintenancePage and triggers status transition', () => {
    render(
      <MemoryRouter>
        <MaintenancePage />
      </MemoryRouter>
    );
    expect(screen.getByText('Cooling System Pressure Test')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Start'));
    expect(mockUpdateMaint).toHaveBeenCalledWith('maint-1', 'IN_PROGRESS');
  });

  it('renders SystemMonitoringPage with honest PostgreSQL and local simulation state', () => {
    render(
      <MemoryRouter>
        <SystemMonitoringPage />
      </MemoryRouter>
    );
    expect(screen.getByText(/Development Local Simulation Mode Active/i)).toBeInTheDocument();
    expect(screen.getByText('DISABLED (LOCAL DEV)')).toBeInTheDocument();
    expect(screen.getByText('120')).toBeInTheDocument();
  });
});
