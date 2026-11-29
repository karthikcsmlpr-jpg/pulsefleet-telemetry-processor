import { describe, expect, it } from 'vitest';
import { transformTelemetryEvent } from '../src/transformer.js';

describe('Condense Custom Transform - transformTelemetryEvent', () => {
  it('normalizes snake_case payloads and attaches Condense pipeline metadata', () => {
    const out = transformTelemetryEvent({
      vehicle_id: 'AMB-101',
      registration_number: 'KA-01-EM-1001',
      latitude: 12.9352,
      longitude: 77.6245,
      speed: 62,
      engine_temperature: 89,
      battery_voltage: 13.8,
      fuel_level: 78,
      tire_pressure: 34.5,
      heartbeat_status: 'healthy',
      gps_status: 'connected',
      mission_status: 'en_route',
      timestamp: '2026-11-29T10:00:00.000Z',
    });

    expect(out.vehicleId).toBe('AMB-101');
    expect(out.registrationNumber).toBe('KA-01-EM-1001');
    expect(out.healthScore).toBe(100);
    expect(out.detectedAnomalies).toHaveLength(0);
    expect(out.pipelineMetadata.source).toBe('condense-custom-transform');
    expect(out.recordedAt).toBe('2026-11-29T10:00:00.000Z');
  });

  it('detects overheat, low battery, and abnormal tire pressure anomalies', () => {
    const out = transformTelemetryEvent({
      vehicleId: 'AMB-104',
      registrationNumber: 'KA-01-EM-1004',
      latitude: 12.925,
      longitude: 77.5938,
      speed: 120,
      engineTemperature: 112.5,
      batteryVoltage: 11.1,
      fuelLevel: 8,
      tirePressure: 22.0,
      heartbeatStatus: 'HEALTHY',
      gpsStatus: 'DISCONNECTED',
      missionStatus: 'EN_ROUTE',
      timestamp: '2026-11-29T10:05:00.000Z',
    });

    expect(out.healthScore).toBe(0);
    const types = out.detectedAnomalies.map((a) => a.alertType);
    expect(types).toContain('ENGINE_OVERHEAT');
    expect(types).toContain('LOW_BATTERY');
    expect(types).toContain('LOW_FUEL');
    expect(types).toContain('ABNORMAL_TIRE_PRESSURE');
    expect(types).toContain('GPS_DISCONNECTED');
    expect(types).toContain('OVERSPEEDING');
  });

  it('throws on missing vehicleId or non-finite numeric fields', () => {
    expect(() =>
      transformTelemetryEvent({
        latitude: 12.9,
        longitude: 77.6,
        speed: Number.NaN,
        engineTemperature: 85,
        batteryVoltage: 13.5,
        fuelLevel: 60,
        tirePressure: 34,
      })
    ).toThrow();
  });
});
