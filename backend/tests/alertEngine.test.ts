import { describe, expect, it } from 'vitest';
import { NoopRealtimeEmitter } from '../src/realtime/socket.js';
import {
  AlertEngineService,
  computeVehicleHealthScore,
  type AnomalyDetector,
} from '../src/services/alertEngine.js';
import type { ValidatedTelemetryInput } from '../src/validators/schemas.js';
import { createInMemoryPrisma } from './helpers/mockPrisma.js';

function makeTelemetry(overrides: Partial<ValidatedTelemetryInput> = {}): ValidatedTelemetryInput {
  return {
    vehicleId: 'AMB-101',
    registrationNumber: 'KA-01-EM-1001',
    latitude: 12.9352,
    longitude: 77.6245,
    speed: 55,
    engineTemperature: 86,
    batteryVoltage: 13.7,
    fuelLevel: 75,
    tirePressure: 34.5,
    tirePressures: { frontLeft: 34.5, frontRight: 34.6, rearLeft: 34.4, rearRight: 34.5 },
    heartbeatStatus: 'HEALTHY',
    gpsStatus: 'CONNECTED',
    missionStatus: 'EN_ROUTE',
    timestamp: new Date().toISOString(),
    ...overrides,
  };
}

describe('AlertEngineService', () => {
  it('computes 100 health score for nominal telemetry and penalizes faults', () => {
    expect(computeVehicleHealthScore(makeTelemetry())).toBe(100);
    const degraded = computeVehicleHealthScore(
      makeTelemetry({ engineTemperature: 110, batteryVoltage: 11.1, fuelLevel: 8 })
    );
    expect(degraded).toBeLessThan(40);
  });

  it('deduplicates repeated breaches, escalates WARNING to CRITICAL, and auto-resolves on recovery', async () => {
    const { prisma, stores } = createInMemoryPrisma();
    const amb = await prisma.ambulance.create({
      data: {
        vehicleId: 'AMB-101',
        registrationNumber: 'KA-01-EM-1001',
        model: 'Force Traveller',
        baseStation: 'Hub 1',
      },
    });

    const engine = new AlertEngineService();
    const emitter = new NoopRealtimeEmitter();

    // 1. Warning overheat
    const r1 = await engine.processTelemetryAlerts(
      prisma,
      amb.id,
      makeTelemetry({ engineTemperature: 101 }),
      emitter
    );
    expect(r1.created).toBe(1);
    expect(stores.alerts).toHaveLength(1);
    expect(stores.alerts[0].severity).toBe('WARNING');

    // 2. Repeated overheat -> deduplicated (no second row created)
    const r2 = await engine.processTelemetryAlerts(
      prisma,
      amb.id,
      makeTelemetry({ engineTemperature: 102 }),
      emitter
    );
    expect(r2.created).toBe(0);
    expect(r2.deduplicated).toBe(1);
    expect(stores.alerts).toHaveLength(1);
    expect(stores.alerts[0].occurrenceCount).toBe(2);

    // 3. Escalates to CRITICAL
    await engine.processTelemetryAlerts(
      prisma,
      amb.id,
      makeTelemetry({ engineTemperature: 111 }),
      emitter
    );
    expect(stores.alerts[0].severity).toBe('CRITICAL');
    expect(stores.alerts[0].occurrenceCount).toBe(3);

    // 4. Hysteresis check: 96°C is below 98 warning, but not below (98 - 3 = 95)
    const rStillHot = await engine.processTelemetryAlerts(
      prisma,
      amb.id,
      makeTelemetry({ engineTemperature: 96 }),
      emitter
    );
    expect(rStillHot.resolved).toBe(0);
    expect(stores.alerts[0].status).toBe('ACTIVE');

    // 5. Recovery below 95°C resolves alert
    const rRecovered = await engine.processTelemetryAlerts(
      prisma,
      amb.id,
      makeTelemetry({ engineTemperature: 90 }),
      emitter
    );
    expect(rRecovered.resolved).toBe(1);
    expect(stores.alerts[0].status).toBe('RESOLVED');
  });

  it('detects single-wheel flat tire from tirePressures breakdown', () => {
    const engine = new AlertEngineService();
    const candidates = engine.evaluateCandidates(
      makeTelemetry({
        tirePressure: 34,
        tirePressures: { frontLeft: 21.5, frontRight: 35, rearLeft: 34.5, rearRight: 35 },
      })
    );
    const tireAlert = candidates.find((c) => c.alertType === 'ABNORMAL_TIRE_PRESSURE');
    expect(tireAlert).toBeDefined();
    expect(tireAlert?.severity).toBe('CRITICAL');
    expect(tireAlert?.metricValue).toBe(21.5);
  });

  it('supports modular custom ML/external anomaly detectors', () => {
    const engine = new AlertEngineService();
    const mlDetector: AnomalyDetector = {
      name: 'mock-ml-anomaly-scorer',
      evaluate: () => [
        {
          alertType: 'CONDENSE_ANOMALY',
          severity: 'INFO',
          title: 'ML Vibration Anomaly',
          message: 'Custom detector flagged vibration pattern.',
          metricName: 'vibrationScore',
          metricValue: 0.91,
          thresholdValue: 0.85,
          source: 'CONDENSE_PIPELINE',
        },
      ],
    };
    engine.registerDetector(mlDetector);
    const candidates = engine.evaluateCandidates(makeTelemetry());
    expect(candidates.some((c) => c.alertType === 'CONDENSE_ANOMALY')).toBe(true);
  });

  it('marks stale vehicles offline and raises deduplicated VEHICLE_OFFLINE alert', async () => {
    const { prisma, stores } = createInMemoryPrisma();
    await prisma.ambulance.create({
      data: {
        vehicleId: 'AMB-112',
        registrationNumber: 'KA-01-EM-1012',
        model: 'Tata Winger',
        baseStation: 'West Hub',
        status: 'ACTIVE',
        lastHeartbeatAt: new Date(Date.now() - 60_000),
      },
    });

    const engine = new AlertEngineService();
    const marked = await engine.checkOfflineVehicles(prisma, new NoopRealtimeEmitter());
    expect(marked).toBe(1);
    expect(stores.ambulances[0].status).toBe('OFFLINE');
    expect(stores.alerts).toHaveLength(1);
    expect(stores.alerts[0].alertType).toBe('VEHICLE_OFFLINE');

    // Second watchdog sweep deduplicates instead of creating duplicate offline alert
    const marked2 = await engine.checkOfflineVehicles(prisma, new NoopRealtimeEmitter());
    expect(marked2).toBe(0);
    expect(stores.alerts).toHaveLength(1);
    expect(stores.alerts[0].occurrenceCount).toBe(2);
  });
});
