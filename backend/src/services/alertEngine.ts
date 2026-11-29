import type { PrismaClient } from '@prisma/client';
import { loadAlertThresholds, type AlertThresholds } from '../config/thresholds.js';
import type { RealtimeEmitter } from '../realtime/socket.js';
import type { ValidatedTelemetryInput } from '../validators/schemas.js';

export type ManagedAlertType =
  | 'ENGINE_OVERHEAT'
  | 'LOW_BATTERY'
  | 'LOW_FUEL'
  | 'ABNORMAL_TIRE_PRESSURE'
  | 'GPS_DISCONNECTED'
  | 'VEHICLE_OFFLINE'
  | 'OVERSPEEDING'
  | 'CONDENSE_ANOMALY';

export type AlertSeverityLevel = 'CRITICAL' | 'WARNING' | 'INFO';

export interface AlertCandidate {
  alertType: ManagedAlertType;
  severity: AlertSeverityLevel;
  title: string;
  message: string;
  metricName: string;
  metricValue?: number;
  thresholdValue?: number;
  source: 'ALERT_ENGINE' | 'CONDENSE_PIPELINE';
}

export interface AnomalyDetector {
  readonly name: string;
  evaluate(telemetry: ValidatedTelemetryInput, thresholds: AlertThresholds): AlertCandidate[];
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function getWorstTirePressure(telemetry: ValidatedTelemetryInput): number {
  const candidates = [telemetry.tirePressure];
  if (telemetry.tirePressures) {
    candidates.push(
      telemetry.tirePressures.frontLeft,
      telemetry.tirePressures.frontRight,
      telemetry.tirePressures.rearLeft,
      telemetry.tirePressures.rearRight
    );
  }
  const nominal = 35;
  return candidates.reduce((worst, current) =>
    Math.abs(current - nominal) > Math.abs(worst - nominal) ? current : worst
  );
}

export function computeVehicleHealthScore(
  telemetry: ValidatedTelemetryInput,
  thresholds: AlertThresholds = loadAlertThresholds()
): number {
  let score = 100;

  if (telemetry.engineTemperature >= thresholds.engineTempCriticalC) {
    score -= 28;
  } else if (telemetry.engineTemperature >= thresholds.engineTempWarningC) {
    score -= 12;
  }

  if (telemetry.batteryVoltage <= thresholds.batteryCriticalV) {
    score -= 20;
  } else if (telemetry.batteryVoltage <= thresholds.batteryWarningV) {
    score -= 10;
  }

  if (telemetry.fuelLevel <= thresholds.fuelCriticalPct) {
    score -= 20;
  } else if (telemetry.fuelLevel <= thresholds.fuelWarningPct) {
    score -= 9;
  }

  const worstTire = getWorstTirePressure(telemetry);
  if (worstTire <= thresholds.tireMinCriticalPsi || worstTire >= thresholds.tireMaxCriticalPsi) {
    score -= 22;
  } else if (worstTire <= thresholds.tireMinWarningPsi || worstTire >= thresholds.tireMaxWarningPsi) {
    score -= 10;
  }

  if (telemetry.gpsStatus === 'DISCONNECTED') {
    score -= 15;
  } else if (telemetry.gpsStatus === 'WEAK') {
    score -= 5;
  }

  if (telemetry.heartbeatStatus === 'LOST') {
    score -= 25;
  } else if (telemetry.heartbeatStatus === 'DEGRADED') {
    score -= 8;
  }

  if (telemetry.speed >= thresholds.overspeedCriticalKmh) {
    score -= 15;
  } else if (telemetry.speed >= thresholds.overspeedWarningKmh) {
    score -= 6;
  }

  return Math.round(clamp(score, 0, 100) * 10) / 10;
}

export class RuleBasedAnomalyDetector implements AnomalyDetector {
  public readonly name = 'rule-based-detector';

  evaluate(telemetry: ValidatedTelemetryInput, thresholds: AlertThresholds): AlertCandidate[] {
    const candidates: AlertCandidate[] = [];

    if (telemetry.engineTemperature >= thresholds.engineTempCriticalC) {
      candidates.push({
        alertType: 'ENGINE_OVERHEAT',
        severity: 'CRITICAL',
        title: 'Engine Overheating Detected',
        message: `Engine temperature ${telemetry.engineTemperature.toFixed(1)}°C exceeded critical threshold (${thresholds.engineTempCriticalC}°C).`,
        metricName: 'engineTemperature',
        metricValue: telemetry.engineTemperature,
        thresholdValue: thresholds.engineTempCriticalC,
        source: 'ALERT_ENGINE',
      });
    } else if (telemetry.engineTemperature >= thresholds.engineTempWarningC) {
      candidates.push({
        alertType: 'ENGINE_OVERHEAT',
        severity: 'WARNING',
        title: 'Elevated Engine Temperature',
        message: `Engine temperature ${telemetry.engineTemperature.toFixed(1)}°C exceeded warning threshold (${thresholds.engineTempWarningC}°C).`,
        metricName: 'engineTemperature',
        metricValue: telemetry.engineTemperature,
        thresholdValue: thresholds.engineTempWarningC,
        source: 'ALERT_ENGINE',
      });
    }

    if (telemetry.batteryVoltage <= thresholds.batteryCriticalV) {
      candidates.push({
        alertType: 'LOW_BATTERY',
        severity: 'CRITICAL',
        title: 'Critical Battery Voltage Drop',
        message: `Battery voltage at ${telemetry.batteryVoltage.toFixed(2)}V (critical <= ${thresholds.batteryCriticalV}V).`,
        metricName: 'batteryVoltage',
        metricValue: telemetry.batteryVoltage,
        thresholdValue: thresholds.batteryCriticalV,
        source: 'ALERT_ENGINE',
      });
    } else if (telemetry.batteryVoltage <= thresholds.batteryWarningV) {
      candidates.push({
        alertType: 'LOW_BATTERY',
        severity: 'WARNING',
        title: 'Low Battery Voltage',
        message: `Battery voltage at ${telemetry.batteryVoltage.toFixed(2)}V (warning <= ${thresholds.batteryWarningV}V).`,
        metricName: 'batteryVoltage',
        metricValue: telemetry.batteryVoltage,
        thresholdValue: thresholds.batteryWarningV,
        source: 'ALERT_ENGINE',
      });
    }

    if (telemetry.fuelLevel <= thresholds.fuelCriticalPct) {
      candidates.push({
        alertType: 'LOW_FUEL',
        severity: 'CRITICAL',
        title: 'Critical Fuel Level',
        message: `Fuel reserve critically low at ${telemetry.fuelLevel.toFixed(1)}% (<= ${thresholds.fuelCriticalPct}%).`,
        metricName: 'fuelLevel',
        metricValue: telemetry.fuelLevel,
        thresholdValue: thresholds.fuelCriticalPct,
        source: 'ALERT_ENGINE',
      });
    } else if (telemetry.fuelLevel <= thresholds.fuelWarningPct) {
      candidates.push({
        alertType: 'LOW_FUEL',
        severity: 'WARNING',
        title: 'Low Fuel Reserve',
        message: `Fuel level dropped to ${telemetry.fuelLevel.toFixed(1)}% (warning <= ${thresholds.fuelWarningPct}%).`,
        metricName: 'fuelLevel',
        metricValue: telemetry.fuelLevel,
        thresholdValue: thresholds.fuelWarningPct,
        source: 'ALERT_ENGINE',
      });
    }

    const worstTire = getWorstTirePressure(telemetry);
    if (worstTire <= thresholds.tireMinCriticalPsi || worstTire >= thresholds.tireMaxCriticalPsi) {
      const isLow = worstTire <= thresholds.tireMinCriticalPsi;
      candidates.push({
        alertType: 'ABNORMAL_TIRE_PRESSURE',
        severity: 'CRITICAL',
        title: isLow ? 'Critical Tire Underpressure' : 'Critical Tire Overpressure',
        message: `Tire pressure reading at ${worstTire.toFixed(1)} PSI (critical bounds ${thresholds.tireMinCriticalPsi}-${thresholds.tireMaxCriticalPsi} PSI).`,
        metricName: 'tirePressure',
        metricValue: worstTire,
        thresholdValue: isLow ? thresholds.tireMinCriticalPsi : thresholds.tireMaxCriticalPsi,
        source: 'ALERT_ENGINE',
      });
    } else if (worstTire <= thresholds.tireMinWarningPsi || worstTire >= thresholds.tireMaxWarningPsi) {
      const isLow = worstTire <= thresholds.tireMinWarningPsi;
      candidates.push({
        alertType: 'ABNORMAL_TIRE_PRESSURE',
        severity: 'WARNING',
        title: 'Abnormal Tire Pressure',
        message: `Tire pressure reading at ${worstTire.toFixed(1)} PSI outside normal range (${thresholds.tireMinWarningPsi}-${thresholds.tireMaxWarningPsi} PSI).`,
        metricName: 'tirePressure',
        metricValue: worstTire,
        thresholdValue: isLow ? thresholds.tireMinWarningPsi : thresholds.tireMaxWarningPsi,
        source: 'ALERT_ENGINE',
      });
    }

    if (telemetry.gpsStatus === 'DISCONNECTED') {
      candidates.push({
        alertType: 'GPS_DISCONNECTED',
        severity: 'WARNING',
        title: 'GPS Signal Disconnected',
        message: `Vehicle ${telemetry.vehicleId} lost GPS satellite lock.`,
        metricName: 'gpsStatus',
        metricValue: 0,
        thresholdValue: 1,
        source: 'ALERT_ENGINE',
      });
    }

    if (telemetry.speed >= thresholds.overspeedCriticalKmh) {
      candidates.push({
        alertType: 'OVERSPEEDING',
        severity: 'CRITICAL',
        title: 'Severe Overspeeding Detected',
        message: `Speed ${telemetry.speed.toFixed(1)} km/h exceeded critical limit (${thresholds.overspeedCriticalKmh} km/h).`,
        metricName: 'speed',
        metricValue: telemetry.speed,
        thresholdValue: thresholds.overspeedCriticalKmh,
        source: 'ALERT_ENGINE',
      });
    } else if (telemetry.speed >= thresholds.overspeedWarningKmh) {
      candidates.push({
        alertType: 'OVERSPEEDING',
        severity: 'WARNING',
        title: 'Speed Threshold Exceeded',
        message: `Speed ${telemetry.speed.toFixed(1)} km/h exceeded warning limit (${thresholds.overspeedWarningKmh} km/h).`,
        metricName: 'speed',
        metricValue: telemetry.speed,
        thresholdValue: thresholds.overspeedWarningKmh,
        source: 'ALERT_ENGINE',
      });
    }

    // Also carry upstream Condense pipeline-detected anomalies not already represented
    if (telemetry.detectedAnomalies) {
      for (const upstream of telemetry.detectedAnomalies) {
        if (!candidates.some((c) => c.alertType === upstream.alertType)) {
          candidates.push({
            alertType: upstream.alertType,
            severity: upstream.severity,
            title: `Condense Pipeline: ${upstream.alertType.replace(/_/g, ' ')}`,
            message: upstream.message,
            metricName: upstream.metricName,
            metricValue: upstream.metricValue,
            thresholdValue: upstream.thresholdValue,
            source: 'CONDENSE_PIPELINE',
          });
        }
      }
    }

    return candidates;
  }
}

export function isConditionRecovered(
  alertType: string,
  telemetry: ValidatedTelemetryInput,
  thresholds: AlertThresholds
): boolean {
  switch (alertType) {
    case 'ENGINE_OVERHEAT':
      return telemetry.engineTemperature < thresholds.engineTempWarningC - thresholds.engineTempHysteresisC;
    case 'LOW_BATTERY':
      return telemetry.batteryVoltage > thresholds.batteryWarningV + thresholds.batteryHysteresisV;
    case 'LOW_FUEL':
      return telemetry.fuelLevel > thresholds.fuelWarningPct + thresholds.fuelHysteresisPct;
    case 'ABNORMAL_TIRE_PRESSURE': {
      const worst = getWorstTirePressure(telemetry);
      return (
        worst > thresholds.tireMinWarningPsi + thresholds.tireHysteresisPsi &&
        worst < thresholds.tireMaxWarningPsi - thresholds.tireHysteresisPsi
      );
    }
    case 'GPS_DISCONNECTED':
      return telemetry.gpsStatus === 'CONNECTED';
    case 'OVERSPEEDING':
      return telemetry.speed < thresholds.overspeedWarningKmh - thresholds.overspeedHysteresisKmh;
    case 'VEHICLE_OFFLINE':
      return telemetry.heartbeatStatus !== 'LOST';
    default:
      return false;
  }
}

const SEVERITY_RANK: Record<AlertSeverityLevel, number> = {
  INFO: 1,
  WARNING: 2,
  CRITICAL: 3,
};

export interface AlertProcessingSummary {
  created: number;
  deduplicated: number;
  resolved: number;
}

export class AlertEngineService {
  private readonly detectors: AnomalyDetector[] = [new RuleBasedAnomalyDetector()];
  public readonly thresholds: AlertThresholds;

  constructor(thresholds: AlertThresholds = loadAlertThresholds()) {
    this.thresholds = thresholds;
  }

  /**
   * Extension point for future ML-based anomaly scorers.
   */
  public registerDetector(detector: AnomalyDetector): void {
    this.detectors.push(detector);
  }

  public evaluateCandidates(telemetry: ValidatedTelemetryInput): AlertCandidate[] {
    const merged = new Map<string, AlertCandidate>();
    for (const detector of this.detectors) {
      for (const candidate of detector.evaluate(telemetry, this.thresholds)) {
        const existing = merged.get(candidate.alertType);
        if (!existing || SEVERITY_RANK[candidate.severity] > SEVERITY_RANK[existing.severity]) {
          merged.set(candidate.alertType, candidate);
        }
      }
    }
    return Array.from(merged.values());
  }

  public async processTelemetryAlerts(
    prisma: PrismaClient,
    ambulanceId: string,
    telemetry: ValidatedTelemetryInput,
    emitter: RealtimeEmitter
  ): Promise<AlertProcessingSummary> {
    const now = new Date();
    const candidates = this.evaluateCandidates(telemetry);
    const openAlerts = await prisma.alert.findMany({
      where: {
        ambulanceId,
        status: { in: ['ACTIVE', 'ACKNOWLEDGED'] },
      },
    });

    const openByDedupeKey = new Map(openAlerts.map((a) => [a.dedupeKey, a]));
    const activeCandidateTypes = new Set(candidates.map((c) => c.alertType));

    let created = 0;
    let deduplicated = 0;
    let resolved = 0;

    for (const candidate of candidates) {
      const dedupeKey = `${telemetry.vehicleId}:${candidate.alertType}`;
      const existing = openByDedupeKey.get(dedupeKey);

      if (existing) {
        const escalated =
          SEVERITY_RANK[candidate.severity] > SEVERITY_RANK[existing.severity as AlertSeverityLevel];
        const updated = await prisma.alert.update({
          where: { id: existing.id },
          data: {
            occurrenceCount: { increment: 1 },
            lastTriggeredAt: now,
            metricValue: candidate.metricValue ?? existing.metricValue,
            ...(escalated
              ? {
                  severity: candidate.severity,
                  title: candidate.title,
                  message: candidate.message,
                  thresholdValue: candidate.thresholdValue,
                  status: 'ACTIVE',
                }
              : {}),
          },
          include: {
            ambulance: { select: { vehicleId: true, registrationNumber: true, baseStation: true } },
          },
        });
        deduplicated += 1;
        emitter.emitAlertUpdated(updated);
      } else {
        const createdAlert = await prisma.alert.create({
          data: {
            ambulanceId,
            vehicleId: telemetry.vehicleId,
            alertType: candidate.alertType,
            severity: candidate.severity,
            title: candidate.title,
            message: candidate.message,
            metricName: candidate.metricName,
            metricValue: candidate.metricValue,
            thresholdValue: candidate.thresholdValue,
            status: 'ACTIVE',
            dedupeKey,
            source: candidate.source,
            occurrenceCount: 1,
            firstTriggeredAt: now,
            lastTriggeredAt: now,
          },
          include: {
            ambulance: { select: { vehicleId: true, registrationNumber: true, baseStation: true } },
          },
        });
        created += 1;
        emitter.emitAlertCreated(createdAlert);
      }
    }

    // Recovery logic with hysteresis: resolve alerts whose underlying conditions cleared
    for (const openAlert of openAlerts) {
      if (activeCandidateTypes.has(openAlert.alertType as ManagedAlertType)) {
        continue;
      }
      if (isConditionRecovered(openAlert.alertType, telemetry, this.thresholds)) {
        const resolvedAlert = await prisma.alert.update({
          where: { id: openAlert.id },
          data: {
            status: 'RESOLVED',
            resolvedAt: now,
          },
          include: {
            ambulance: { select: { vehicleId: true, registrationNumber: true, baseStation: true } },
          },
        });
        resolved += 1;
        emitter.emitAlertResolved(resolvedAlert);
      }
    }

    return { created, deduplicated, resolved };
  }

  public async checkOfflineVehicles(
    prisma: PrismaClient,
    emitter: RealtimeEmitter
  ): Promise<number> {
    const cutoff = new Date(Date.now() - this.thresholds.offlineTimeoutSeconds * 1000);
    const staleAmbulances = await prisma.ambulance.findMany({
      where: {
        status: { notIn: ['MAINTENANCE'] },
        OR: [{ lastHeartbeatAt: { lt: cutoff } }, { lastHeartbeatAt: null }],
      },
    });

    let markedOffline = 0;
    const now = new Date();

    for (const amb of staleAmbulances) {
      if (amb.status !== 'OFFLINE') {
        await prisma.ambulance.update({
          where: { id: amb.id },
          data: {
            status: 'OFFLINE',
            currentMissionStatus: 'OFFLINE',
          },
        });
        markedOffline += 1;
      }

      const dedupeKey = `${amb.vehicleId}:VEHICLE_OFFLINE`;
      const existing = await prisma.alert.findFirst({
        where: {
          dedupeKey,
          status: { in: ['ACTIVE', 'ACKNOWLEDGED'] },
        },
      });

      const silenceSeconds = amb.lastHeartbeatAt
        ? Math.round((now.getTime() - amb.lastHeartbeatAt.getTime()) / 1000)
        : this.thresholds.offlineTimeoutSeconds;

      if (existing) {
        const updated = await prisma.alert.update({
          where: { id: existing.id },
          data: {
            lastTriggeredAt: now,
            metricValue: silenceSeconds,
            occurrenceCount: { increment: 1 },
          },
          include: {
            ambulance: { select: { vehicleId: true, registrationNumber: true, baseStation: true } },
          },
        });
        emitter.emitAlertUpdated(updated);
      } else {
        const createdAlert = await prisma.alert.create({
          data: {
            ambulanceId: amb.id,
            vehicleId: amb.vehicleId,
            alertType: 'VEHICLE_OFFLINE',
            severity: 'CRITICAL',
            title: 'Vehicle Telemetry Offline',
            message: `No telemetry received from ${amb.vehicleId} for ${silenceSeconds}s (limit: ${this.thresholds.offlineTimeoutSeconds}s).`,
            metricName: 'heartbeatTimeoutSeconds',
            metricValue: silenceSeconds,
            thresholdValue: this.thresholds.offlineTimeoutSeconds,
            status: 'ACTIVE',
            dedupeKey,
            source: 'ALERT_ENGINE',
            occurrenceCount: 1,
            firstTriggeredAt: now,
            lastTriggeredAt: now,
          },
          include: {
            ambulance: { select: { vehicleId: true, registrationNumber: true, baseStation: true } },
          },
        });
        emitter.emitAlertCreated(createdAlert);
      }
    }

    return markedOffline;
  }
}
