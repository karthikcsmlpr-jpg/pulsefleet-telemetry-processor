export type UserRole = 'ADMIN' | 'DISPATCHER' | 'OPERATOR' | 'MAINTENANCE';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  isDevSeed?: boolean;
}

export type AmbulanceStatus = 'ACTIVE' | 'DISPATCHED' | 'MAINTENANCE' | 'OFFLINE';
export type MissionStatus = 'IDLE' | 'EN_ROUTE' | 'ON_SCENE' | 'TRANSPORTING' | 'RETURNING' | 'OFFLINE';
export type HeartbeatStatus = 'HEALTHY' | 'DEGRADED' | 'LOST';
export type GpsStatus = 'CONNECTED' | 'WEAK' | 'DISCONNECTED';

export interface TirePressures {
  frontLeft: number;
  frontRight: number;
  rearLeft: number;
  rearRight: number;
}

export interface TelemetryRecord {
  id: string;
  ambulanceId: string;
  vehicleId: string;
  registrationNumber: string;
  latitude: number;
  longitude: number;
  speed: number;
  engineTemperature: number;
  batteryVoltage: number;
  fuelLevel: number;
  tirePressure: number;
  tirePressures?: TirePressures | null;
  heartbeatStatus: HeartbeatStatus;
  gpsStatus: GpsStatus;
  missionStatus: MissionStatus;
  healthScore: number;
  sourcePipeline: string;
  pipelineMetadata?: Record<string, unknown> | null;
  recordedAt: string;
  ingestedAt: string;
}

export interface Ambulance {
  id: string;
  vehicleId: string;
  registrationNumber: string;
  model: string;
  baseStation: string;
  status: AmbulanceStatus;
  currentMissionStatus: MissionStatus;
  healthScore: number;
  lastLatitude: number | null;
  lastLongitude: number | null;
  lastSpeed: number | null;
  lastHeartbeatAt: string | null;
  latestTelemetry?: TelemetryRecord | null;
  activeAlertCount?: number;
  pendingMaintenanceCount?: number;
}

export type AlertSeverity = 'CRITICAL' | 'WARNING' | 'INFO';
export type AlertStatus = 'ACTIVE' | 'ACKNOWLEDGED' | 'RESOLVED';

export interface AlertRecord {
  id: string;
  ambulanceId: string;
  vehicleId: string;
  alertType: string;
  severity: AlertSeverity;
  title: string;
  message: string;
  metricName: string;
  metricValue: number | null;
  thresholdValue: number | null;
  status: AlertStatus;
  dedupeKey: string;
  source: 'ALERT_ENGINE' | 'CONDENSE_PIPELINE';
  occurrenceCount: number;
  firstTriggeredAt: string;
  lastTriggeredAt: string;
  acknowledgedAt: string | null;
  acknowledgedNote: string | null;
  resolvedAt: string | null;
  ambulance?: {
    vehicleId: string;
    registrationNumber: string;
    baseStation?: string;
  };
  acknowledgedBy?: {
    id: string;
    name: string;
    email: string;
  } | null;
}

export type MaintenanceStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'OVERDUE';
export type MaintenancePriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type MaintenanceType = 'PREVENTIVE' | 'CORRECTIVE' | 'EMERGENCY_REPAIR' | 'INSPECTION';

export interface MaintenanceRecord {
  id: string;
  ambulanceId: string;
  title: string;
  maintenanceType: MaintenanceType;
  faultCode: string | null;
  faultDescription: string | null;
  status: MaintenanceStatus;
  priority: MaintenancePriority;
  scheduledDate: string;
  completedDate: string | null;
  odometerKm: number | null;
  technicianName: string | null;
  costEstimate: number | null;
  notes: string | null;
  ambulance?: {
    id: string;
    vehicleId: string;
    registrationNumber: string;
    model: string;
  };
}

export interface FleetStats {
  totalAmbulances: number;
  activeVehicles: number;
  dispatchedVehicles: number;
  maintenanceVehicles: number;
  offlineVehicles: number;
  activeEmergencies: number;
  activeAlerts: number;
  criticalAlerts: number;
  warningAlerts: number;
  fleetHealthScore: number;
  missionBreakdown: Record<string, number>;
  timestamp: string;
}

export interface SystemHealth {
  status: 'healthy' | 'degraded';
  service: string;
  environment: string;
  uptimeSeconds: number;
  timestamp: string;
  telemetryMode: 'kafka-condense' | 'local-simulation';
  database: {
    provider: string;
    connected: boolean;
    latencyMs: number | null;
    error?: string;
  };
  kafka: {
    enabled: boolean;
    connected: boolean;
    brokers: string[];
    inputTopic: string;
    outputTopic: string;
    alertsTopic: string;
    groupId: string;
    securityProtocol: string;
    lastError: string | null;
    lastHeartbeatAt: string | null;
  };
  condense: {
    workspaceName: string;
    pipelineName: string;
    ingestMode: string;
    status: string;
    lastCondenseEventAt: string | null;
    eventsFromCondense: number;
  };
  ingestion: {
    totalEventsIngested: number;
    validationFailures: number;
    deduplicatedAlertsCount: number;
    lastTelemetryAt: string | null;
    lastSourcePipeline: string | null;
    eventsLastMinute: number;
  };
  thresholds: Record<string, number>;
}
