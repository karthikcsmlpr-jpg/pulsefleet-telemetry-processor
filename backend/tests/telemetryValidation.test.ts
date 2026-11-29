import { describe, expect, it } from 'vitest';
import { normalizeCondensePayload } from '../src/integrations/condense/kafkaCondenseAdapter.js';
import { telemetryPayloadSchema } from '../src/validators/schemas.js';

describe('Telemetry Payload Validation & Condense Normalization', () => {
  it('validates canonical telemetry payload', () => {
    const result = telemetryPayloadSchema.safeParse({
      vehicleId: 'AMB-101',
      registrationNumber: 'KA-01-EM-1001',
      latitude: 12.9352,
      longitude: 77.6245,
      speed: 65,
      engineTemperature: 89.5,
      batteryVoltage: 13.8,
      fuelLevel: 72,
      tirePressure: 34.5,
      tirePressures: { frontLeft: 34.5, frontRight: 34.6, rearLeft: 34.4, rearRight: 34.5 },
      heartbeatStatus: 'HEALTHY',
      gpsStatus: 'CONNECTED',
      missionStatus: 'EN_ROUTE',
      timestamp: '2026-11-29T10:00:00.000Z',
    });
    expect(result.success).toBe(true);
  });

  it('rejects out-of-range coordinates, negative fuel, and invalid timestamps', () => {
    const result = telemetryPayloadSchema.safeParse({
      vehicleId: 'AMB-101',
      registrationNumber: 'KA-01-EM-1001',
      latitude: 140,
      longitude: 77.6,
      speed: -10,
      engineTemperature: 90,
      batteryVoltage: 13.5,
      fuelLevel: 120,
      tirePressure: 35,
      heartbeatStatus: 'HEALTHY',
      gpsStatus: 'CONNECTED',
      missionStatus: 'IDLE',
      timestamp: 'not-a-date',
    });
    expect(result.success).toBe(false);
  });

  it('normalizes snake_case Condense Data Utility fields before Zod parsing', () => {
    const normalized = normalizeCondensePayload({
      vehicle_id: 'AMB-102',
      registration_number: 'KA-01-EM-1002',
      latitude: '12.9784',
      longitude: '77.6408',
      speed: '55',
      engine_temperature: '91.2',
      battery_voltage: '13.6',
      fuel_level: '64',
      tire_pressure: '35',
      heartbeat_status: 'healthy',
      gps_status: 'connected',
      mission_status: 'transporting',
      timestamp: '2026-11-29T10:01:00.000Z',
      pipelineMetadata: { source: 'condense-data-utility' },
    });

    const result = telemetryPayloadSchema.safeParse(normalized);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.vehicleId).toBe('AMB-102');
      expect(result.data.missionStatus).toBe('TRANSPORTING');
    }
  });
});
