export interface RawTelemetryInput {
  vehicleId?: string;
  vehicle_id?: string;
  registrationNumber?: string;
  registration_number?: string;
  latitude: number;
  longitude: number;
  speed: number;
  engineTemperature?: number;
  engine_temperature?: number;
  batteryVoltage?: number;
  battery_voltage?: number;
  fuelLevel?: number;
  fuel_level?: number;
  tirePressure?: number;
  tire_pressure?: number;
  tirePressures?: {
    frontLeft: number;
    frontRight: number;
    rearLeft: number;
    rearRight: number;
  };
  heartbeatStatus?: string;
  heartbeat_status?: string;
  gpsStatus?: string;
  gps_status?: string;
  missionStatus?: string;
  mission_status?: string;
  timestamp?: string;
  recordedAt?: string;
}

export interface DetectedAnomaly {
  alertType:
    | 'ENGINE_OVERHEAT'
    | 'LOW_BATTERY'
    | 'LOW_FUEL'
    | 'ABNORMAL_TIRE_PRESSURE'
    | 'GPS_DISCONNECTED'
    | 'OVERSPEEDING';
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  metricName: string;
  metricValue: number;
  thresholdValue: number;
  message: string;
}

export interface ProcessedTelemetryOutput {
  vehicleId: string;
  registrationNumber: string;
  latitude: number;
  longitude: number;
  speed: number;
  engineTemperature: number;
  batteryVoltage: number;
  fuelLevel: number;
  tirePressure: number;
  tirePressures?: {
    frontLeft: number;
    frontRight: number;
    rearLeft: number;
    rearRight: number;
  };
  heartbeatStatus: 'HEALTHY' | 'DEGRADED' | 'LOST';
  gpsStatus: 'CONNECTED' | 'WEAK' | 'DISCONNECTED';
  missionStatus: 'IDLE' | 'EN_ROUTE' | 'ON_SCENE' | 'TRANSPORTING' | 'RETURNING' | 'OFFLINE';
  healthScore: number;
  detectedAnomalies: DetectedAnomaly[];
  recordedAt: string;
  pipelineMetadata: {
    source: string;
    workspaceName: string;
    pipelineName: string;
    transformVersion: string;
    processedAt: string;
  };
}

export interface TransformThresholds {
  engineTempWarningC: number;
  engineTempCriticalC: number;
  batteryWarningV: number;
  batteryCriticalV: number;
  fuelWarningPct: number;
  fuelCriticalPct: number;
  tireMinWarningPsi: number;
  tireMinCriticalPsi: number;
  tireMaxWarningPsi: number;
  tireMaxCriticalPsi: number;
  overspeedWarningKmh: number;
  overspeedCriticalKmh: number;
}

export const DEFAULT_TRANSFORM_THRESHOLDS: TransformThresholds = {
  engineTempWarningC: Number(process.env.ALERT_ENGINE_TEMP_WARNING_C ?? 98),
  engineTempCriticalC: Number(process.env.ALERT_ENGINE_TEMP_CRITICAL_C ?? 108),
  batteryWarningV: Number(process.env.ALERT_BATTERY_WARNING_V ?? 12.0),
  batteryCriticalV: Number(process.env.ALERT_BATTERY_CRITICAL_V ?? 11.3),
  fuelWarningPct: Number(process.env.ALERT_FUEL_WARNING_PCT ?? 20),
  fuelCriticalPct: Number(process.env.ALERT_FUEL_CRITICAL_PCT ?? 10),
  tireMinWarningPsi: Number(process.env.ALERT_TIRE_MIN_WARNING_PSI ?? 28),
  tireMinCriticalPsi: Number(process.env.ALERT_TIRE_MIN_CRITICAL_PSI ?? 24),
  tireMaxWarningPsi: Number(process.env.ALERT_TIRE_MAX_WARNING_PSI ?? 42),
  tireMaxCriticalPsi: Number(process.env.ALERT_TIRE_MAX_CRITICAL_PSI ?? 46),
  overspeedWarningKmh: Number(process.env.ALERT_OVERSPEED_WARNING_KMH ?? 95),
  overspeedCriticalKmh: Number(process.env.ALERT_OVERSPEED_CRITICAL_KMH ?? 115),
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function normalizeEnum<T extends string>(raw: string | undefined, allowed: readonly T[], fallback: T): T {
  const upper = (raw ?? '').trim().toUpperCase() as T;
  return allowed.includes(upper) ? upper : fallback;
}

/**
 * Computes deterministic vehicle health score (0-100) and evaluates streaming anomaly rules.
 */
export function evaluateHealthAndAnomalies(
  metrics: {
    speed: number;
    engineTemperature: number;
    batteryVoltage: number;
    fuelLevel: number;
    tirePressure: number;
    heartbeatStatus: 'HEALTHY' | 'DEGRADED' | 'LOST';
    gpsStatus: 'CONNECTED' | 'WEAK' | 'DISCONNECTED';
  },
  thresholds: TransformThresholds = DEFAULT_TRANSFORM_THRESHOLDS
): { healthScore: number; detectedAnomalies: DetectedAnomaly[] } {
  let score = 100;
  const anomalies: DetectedAnomaly[] = [];

  if (metrics.engineTemperature >= thresholds.engineTempCriticalC) {
    score -= 28;
    anomalies.push({
      alertType: 'ENGINE_OVERHEAT',
      severity: 'CRITICAL',
      metricName: 'engineTemperature',
      metricValue: metrics.engineTemperature,
      thresholdValue: thresholds.engineTempCriticalC,
      message: `Engine temperature ${metrics.engineTemperature.toFixed(1)}°C exceeds critical limit (${thresholds.engineTempCriticalC}°C).`,
    });
  } else if (metrics.engineTemperature >= thresholds.engineTempWarningC) {
    score -= 12;
    anomalies.push({
      alertType: 'ENGINE_OVERHEAT',
      severity: 'WARNING',
      metricName: 'engineTemperature',
      metricValue: metrics.engineTemperature,
      thresholdValue: thresholds.engineTempWarningC,
      message: `Engine temperature ${metrics.engineTemperature.toFixed(1)}°C exceeds warning threshold (${thresholds.engineTempWarningC}°C).`,
    });
  }

  if (metrics.batteryVoltage <= thresholds.batteryCriticalV) {
    score -= 20;
    anomalies.push({
      alertType: 'LOW_BATTERY',
      severity: 'CRITICAL',
      metricName: 'batteryVoltage',
      metricValue: metrics.batteryVoltage,
      thresholdValue: thresholds.batteryCriticalV,
      message: `Battery voltage critically low at ${metrics.batteryVoltage.toFixed(2)}V (min ${thresholds.batteryCriticalV}V).`,
    });
  } else if (metrics.batteryVoltage <= thresholds.batteryWarningV) {
    score -= 10;
    anomalies.push({
      alertType: 'LOW_BATTERY',
      severity: 'WARNING',
      metricName: 'batteryVoltage',
      metricValue: metrics.batteryVoltage,
      thresholdValue: thresholds.batteryWarningV,
      message: `Battery voltage low at ${metrics.batteryVoltage.toFixed(2)}V (warning <= ${thresholds.batteryWarningV}V).`,
    });
  }

  if (metrics.fuelLevel <= thresholds.fuelCriticalPct) {
    score -= 20;
    anomalies.push({
      alertType: 'LOW_FUEL',
      severity: 'CRITICAL',
      metricName: 'fuelLevel',
      metricValue: metrics.fuelLevel,
      thresholdValue: thresholds.fuelCriticalPct,
      message: `Fuel level critically low at ${metrics.fuelLevel.toFixed(1)}% (<= ${thresholds.fuelCriticalPct}%).`,
    });
  } else if (metrics.fuelLevel <= thresholds.fuelWarningPct) {
    score -= 9;
    anomalies.push({
      alertType: 'LOW_FUEL',
      severity: 'WARNING',
      metricName: 'fuelLevel',
      metricValue: metrics.fuelLevel,
      thresholdValue: thresholds.fuelWarningPct,
      message: `Fuel level low at ${metrics.fuelLevel.toFixed(1)}% (<= ${thresholds.fuelWarningPct}%).`,
    });
  }

  if (
    metrics.tirePressure <= thresholds.tireMinCriticalPsi ||
    metrics.tirePressure >= thresholds.tireMaxCriticalPsi
  ) {
    score -= 22;
    const isLow = metrics.tirePressure <= thresholds.tireMinCriticalPsi;
    anomalies.push({
      alertType: 'ABNORMAL_TIRE_PRESSURE',
      severity: 'CRITICAL',
      metricName: 'tirePressure',
      metricValue: metrics.tirePressure,
      thresholdValue: isLow ? thresholds.tireMinCriticalPsi : thresholds.tireMaxCriticalPsi,
      message: `Critical tire pressure reading: ${metrics.tirePressure.toFixed(1)} PSI.`,
    });
  } else if (
    metrics.tirePressure <= thresholds.tireMinWarningPsi ||
    metrics.tirePressure >= thresholds.tireMaxWarningPsi
  ) {
    score -= 10;
    const isLow = metrics.tirePressure <= thresholds.tireMinWarningPsi;
    anomalies.push({
      alertType: 'ABNORMAL_TIRE_PRESSURE',
      severity: 'WARNING',
      metricName: 'tirePressure',
      metricValue: metrics.tirePressure,
      thresholdValue: isLow ? thresholds.tireMinWarningPsi : thresholds.tireMaxWarningPsi,
      message: `Abnormal tire pressure warning: ${metrics.tirePressure.toFixed(1)} PSI.`,
    });
  }

  if (metrics.gpsStatus === 'DISCONNECTED') {
    score -= 15;
    anomalies.push({
      alertType: 'GPS_DISCONNECTED',
      severity: 'WARNING',
      metricName: 'gpsStatus',
      metricValue: 0,
      thresholdValue: 1,
      message: 'GPS signal disconnected; last known coordinates retained.',
    });
  } else if (metrics.gpsStatus === 'WEAK') {
    score -= 5;
  }

  if (metrics.heartbeatStatus === 'LOST') {
    score -= 25;
  } else if (metrics.heartbeatStatus === 'DEGRADED') {
    score -= 8;
  }

  if (metrics.speed >= thresholds.overspeedCriticalKmh) {
    score -= 15;
    anomalies.push({
      alertType: 'OVERSPEEDING',
      severity: 'CRITICAL',
      metricName: 'speed',
      metricValue: metrics.speed,
      thresholdValue: thresholds.overspeedCriticalKmh,
      message: `Vehicle speed ${metrics.speed.toFixed(1)} km/h exceeds critical threshold (${thresholds.overspeedCriticalKmh} km/h).`,
    });
  } else if (metrics.speed >= thresholds.overspeedWarningKmh) {
    score -= 6;
    anomalies.push({
      alertType: 'OVERSPEEDING',
      severity: 'WARNING',
      metricName: 'speed',
      metricValue: metrics.speed,
      thresholdValue: thresholds.overspeedWarningKmh,
      message: `Vehicle speed ${metrics.speed.toFixed(1)} km/h exceeds warning threshold (${thresholds.overspeedWarningKmh} km/h).`,
    });
  }

  return {
    healthScore: Math.round(clamp(score, 0, 100) * 10) / 10,
    detectedAnomalies: anomalies,
  };
}

/**
 * Transforms a raw ambulance telemetry record (camelCase or snake_case)
 * into a Condense processed output payload.
 */
export function transformTelemetryEvent(
  raw: RawTelemetryInput,
  options?: {
    workspaceName?: string;
    pipelineName?: string;
    thresholds?: TransformThresholds;
  }
): ProcessedTelemetryOutput {
  const vehicleId = (raw.vehicleId ?? raw.vehicle_id ?? '').trim();
  const registrationNumber = (raw.registrationNumber ?? raw.registration_number ?? '').trim();
  if (!vehicleId || !registrationNumber) {
    throw new Error('Telemetry payload missing required vehicleId or registrationNumber');
  }

  const engineTemperature = Number(raw.engineTemperature ?? raw.engine_temperature);
  const batteryVoltage = Number(raw.batteryVoltage ?? raw.battery_voltage);
  const fuelLevel = Number(raw.fuelLevel ?? raw.fuel_level);
  const tirePressure = Number(raw.tirePressure ?? raw.tire_pressure);
  const speed = Number(raw.speed);

  if (
    [raw.latitude, raw.longitude, speed, engineTemperature, batteryVoltage, fuelLevel, tirePressure].some(
      (n) => !Number.isFinite(n)
    )
  ) {
    throw new Error(`Telemetry numeric validation failed for ${vehicleId}`);
  }

  const heartbeatStatus = normalizeEnum(
    raw.heartbeatStatus ?? raw.heartbeat_status,
    ['HEALTHY', 'DEGRADED', 'LOST'] as const,
    'HEALTHY'
  );
  const gpsStatus = normalizeEnum(
    raw.gpsStatus ?? raw.gps_status,
    ['CONNECTED', 'WEAK', 'DISCONNECTED'] as const,
    'CONNECTED'
  );
  const missionStatus = normalizeEnum(
    raw.missionStatus ?? raw.mission_status,
    ['IDLE', 'EN_ROUTE', 'ON_SCENE', 'TRANSPORTING', 'RETURNING', 'OFFLINE'] as const,
    'IDLE'
  );

  const { healthScore, detectedAnomalies } = evaluateHealthAndAnomalies(
    {
      speed,
      engineTemperature,
      batteryVoltage,
      fuelLevel,
      tirePressure,
      heartbeatStatus,
      gpsStatus,
    },
    options?.thresholds
  );

  const recordedAt = raw.recordedAt ?? raw.timestamp ?? new Date().toISOString();

  return {
    vehicleId,
    registrationNumber,
    latitude: Number(raw.latitude),
    longitude: Number(raw.longitude),
    speed,
    engineTemperature,
    batteryVoltage,
    fuelLevel,
    tirePressure,
    tirePressures: raw.tirePressures,
    heartbeatStatus,
    gpsStatus,
    missionStatus,
    healthScore,
    detectedAnomalies,
    recordedAt: new Date(recordedAt).toISOString(),
    pipelineMetadata: {
      source: 'condense-custom-transform',
      workspaceName: options?.workspaceName ?? process.env.CONDENSE_WORKSPACE_NAME ?? 'pulsefleet-dev',
      pipelineName: options?.pipelineName ?? process.env.CONDENSE_PIPELINE_NAME ?? 'ambulance-telemetry-pipeline',
      transformVersion: '1.0.0',
      processedAt: new Date().toISOString(),
    },
  };
}
