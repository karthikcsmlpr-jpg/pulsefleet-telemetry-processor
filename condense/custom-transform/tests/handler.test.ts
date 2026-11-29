import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
    handleTelemetryEvent,
    parseRawInput,
    validateEnv,
    type AlertEvent,
} from '../src/index.js';
import type { RawTelemetryInput } from '../src/transformer.js';

/**
 * Tests for the thin per-event transform handler (src/index.ts).
 *
 * These tests must NOT require Kafka credentials — importing and calling the
 * pure handler is independent of Kafka connectivity. The `KAFKA_*` env vars
 * are intentionally never set here.
 */

const healthyPayload: RawTelemetryInput = {
    vehicleId: 'AMB-201',
    registrationNumber: 'KA-01-EM-2001',
    latitude: 12.9352,
    longitude: 77.6245,
    speed: 55,
    engineTemperature: 90,
    batteryVoltage: 13.8,
    fuelLevel: 75,
    tirePressure: 34,
    heartbeatStatus: 'HEALTHY',
    gpsStatus: 'CONNECTED',
    missionStatus: 'EN_ROUTE',
    timestamp: '2026-11-29T10:00:00.000Z',
};

const anomalyPayload: RawTelemetryInput = {
    vehicleId: 'AMB-202',
    registrationNumber: 'KA-01-EM-2002',
    latitude: 12.925,
    longitude: 77.5938,
    speed: 120,
    engineTemperature: 112.5,
    batteryVoltage: 11.1,
    fuelLevel: 8,
    tirePressure: 22,
    heartbeatStatus: 'HEALTHY',
    gpsStatus: 'DISCONNECTED',
    missionStatus: 'EN_ROUTE',
    timestamp: '2026-11-29T10:05:00.000Z',
};

describe('handleTelemetryEvent — pure handler', () => {
    it('processes a healthy event from an object payload with no anomalies and a perfect score', () => {
        const { output, alerts } = handleTelemetryEvent(healthyPayload);

        expect(output.vehicleId).toBe('AMB-201');
        expect(output.healthScore).toBe(100);
        expect(output.detectedAnomalies).toHaveLength(0);
        expect(alerts).toHaveLength(0);
        expect(output.pipelineMetadata.source).toBe('condense-custom-transform');
    });

    it('processes a healthy event from a JSON string payload identically to the object form', () => {
        const fromObject = handleTelemetryEvent(healthyPayload);
        const fromString = handleTelemetryEvent(JSON.stringify(healthyPayload));

        expect(fromString.output).toEqual(fromObject.output);
    });

    it('detects anomalies and emits one alert per anomaly with vehicle context attached', () => {
        const { output, alerts } = handleTelemetryEvent(anomalyPayload);

        expect(output.healthScore).toBe(0);
        const alertTypes = output.detectedAnomalies.map((a) => a.alertType);
        expect(alertTypes).toContain('ENGINE_OVERHEAT');
        expect(alertTypes).toContain('LOW_BATTERY');
        expect(alertTypes).toContain('LOW_FUEL');
        expect(alertTypes).toContain('ABNORMAL_TIRE_PRESSURE');
        expect(alertTypes).toContain('GPS_DISCONNECTED');
        expect(alertTypes).toContain('OVERSPEEDING');

        expect(alerts).toHaveLength(output.detectedAnomalies.length);
        for (const alert of alerts) {
            expect(alert.vehicleId).toBe('AMB-202');
            expect(alert.registrationNumber).toBe('KA-01-EM-2002');
            expect(alert.recordedAt).toBe(output.recordedAt);
            expect(alert.pipelineMetadata).toEqual(output.pipelineMetadata);
        }
    });

    it('honours a custom threshold override passed through context', () => {
        // Engine temp 95 is fine at default (warning 98) but trips a 90 warning threshold.
        const { output } = handleTelemetryEvent(
            { ...healthyPayload, engineTemperature: 95 },
            { thresholds: { ...defaultThresholds(), engineTempWarningC: 90 } }
        );

        expect(output.detectedAnomalies.map((a) => a.alertType)).toContain('ENGINE_OVERHEAT');
    });

    it('throws on an empty string payload', () => {
        expect(() => handleTelemetryEvent('')).toThrow(/Empty telemetry payload/);
    });

    it('throws on malformed JSON', () => {
        expect(() => handleTelemetryEvent('{not valid json')).toThrow(/Invalid JSON telemetry payload/);
    });

    it('throws when required fields are missing', () => {
        expect(() =>
            handleTelemetryEvent({ ...healthyPayload, vehicleId: undefined, registrationNumber: undefined })
        ).toThrow(/vehicleId or registrationNumber/);
    });

    it('throws when a numeric field is non-finite', () => {
        expect(() => handleTelemetryEvent({ ...healthyPayload, speed: Number.NaN })).toThrow();
    });
});

describe('parseRawInput', () => {
    it('returns the object unchanged when given an object', () => {
        expect(parseRawInput(healthyPayload)).toBe(healthyPayload);
    });

    it('parses a trimmed JSON string', () => {
        expect(parseRawInput(`  ${JSON.stringify(healthyPayload)}  `).vehicleId).toBe('AMB-201');
    });

    it('rejects null', () => {
        // @ts-expect-error deliberately invalid input
        expect(() => parseRawInput(null)).toThrow(/must be a JSON string or object/);
    });
});

describe('validateEnv', () => {
    const ORIGINAL = { ...process.env };

    beforeEach(() => {
        // Ensure no accidental leakage between cases.
        delete process.env.CONDENSE_INPUT_TOPIC;
        delete process.env.CONDENSE_OUTPUT_TOPIC;
    });

    afterEach(() => {
        process.env = { ...ORIGINAL };
    });

    it('does not require any KAFKA_* variable to be present', () => {
        const env: NodeJS.ProcessEnv = {};
        delete env.KAFKA_BROKERS;
        expect(() => validateEnv(env)).not.toThrow();
    });

    it('accepts empty env because CONDENSE topics have defaults', () => {
        expect(() => validateEnv({})).not.toThrow();
    });

    it('throws when a numeric threshold env var is non-numeric', () => {
        expect(() => validateEnv({ ALERT_ENGINE_TEMP_CRITICAL_C: 'not-a-number' })).toThrow(
            /must be numeric/
        );
    });

    it('throws when a topic env var is present but blank', () => {
        expect(() => validateEnv({ CONDENSE_INPUT_TOPIC: '   ' })).toThrow(/Missing required/);
    });
});

// Local helper mirroring the transformer's default thresholds for the override test.
function defaultThresholds() {
    return {
        engineTempWarningC: 98,
        engineTempCriticalC: 108,
        batteryWarningV: 12.0,
        batteryCriticalV: 11.3,
        fuelWarningPct: 20,
        fuelCriticalPct: 10,
        tireMinWarningPsi: 28,
        tireMinCriticalPsi: 24,
        tireMaxWarningPsi: 42,
        tireMaxCriticalPsi: 46,
        overspeedWarningKmh: 95,
        overspeedCriticalKmh: 115,
    };
}

// Silence an unused-import lint complaint in editors while keeping the type import meaningful.
export type { AlertEvent };
