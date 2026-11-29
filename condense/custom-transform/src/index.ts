import 'dotenv/config';
import {
  transformTelemetryEvent,
  type RawTelemetryInput,
  type ProcessedTelemetryOutput,
  type DetectedAnomaly,
  type TransformThresholds,
} from './transformer.js';

/**
 * Condense Custom Transform — thin per-event handler.
 *
 * This file intentionally does NOT own Kafka connectivity. In a Condense
 * pipeline the platform owns the Input/Output connectors and topic binding;
 * a transform receives an event and returns a processed event.
 *
 * For local end-to-end testing against Docker Kafka, use the separate
 * `localKafkaRunner.ts` harness (npm run dev:kafka).
 */

export interface AlertEvent extends DetectedAnomaly {
  vehicleId: string;
  registrationNumber: string;
  recordedAt: string;
  pipelineMetadata: ProcessedTelemetryOutput['pipelineMetadata'];
}

export interface HandleResult {
  output: ProcessedTelemetryOutput;
  alerts: AlertEvent[];
}

export interface HandlerContext {
  workspaceName?: string;
  pipelineName?: string;
  thresholds?: TransformThresholds;
}

/**
 * Validates required environment variables and fails fast on missing/invalid values.
 * `KAFKA_*` connection vars are deliberately NOT required here — they belong to the
 * local Kafka harness, not the transform handler.
 */
export function validateEnv(env: NodeJS.ProcessEnv = process.env): void {
  const missing: string[] = [];

  const requireNonEmpty = (key: string, fallback?: string) => {
    const value = env[key] ?? fallback;
    if (value === undefined || value === null || String(value).trim() === '') {
      missing.push(key);
    }
  };

  requireNonEmpty('CONDENSE_INPUT_TOPIC', 'condense.pulsefleet.telemetry.raw');
  requireNonEmpty('CONDENSE_OUTPUT_TOPIC', 'condense.pulsefleet.telemetry.normalized');

  const numericEnvKeys = [
    'ALERT_ENGINE_TEMP_WARNING_C',
    'ALERT_ENGINE_TEMP_CRITICAL_C',
    'ALERT_BATTERY_WARNING_V',
    'ALERT_BATTERY_CRITICAL_V',
    'ALERT_FUEL_WARNING_PCT',
    'ALERT_FUEL_CRITICAL_PCT',
    'ALERT_TIRE_MIN_WARNING_PSI',
    'ALERT_TIRE_MIN_CRITICAL_PSI',
    'ALERT_TIRE_MAX_WARNING_PSI',
    'ALERT_TIRE_MAX_CRITICAL_PSI',
    'ALERT_OVERSPEED_WARNING_KMH',
    'ALERT_OVERSPEED_CRITICAL_KMH',
  ];
  for (const key of numericEnvKeys) {
    const value = env[key];
    if (value !== undefined && value !== '' && !Number.isFinite(Number(value))) {
      throw new Error(`Environment variable ${key} must be numeric, got "${value}"`);
    }
  }

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}. ` +
      'Set them in the Condense Application configuration.'
    );
  }
}

/**
 * Parses a raw payload that may arrive as a JSON string or an already-decoded object.
 */
export function parseRawInput(payload: string | RawTelemetryInput): RawTelemetryInput {
  if (typeof payload === 'string') {
    const trimmed = payload.trim();
    if (trimmed === '') {
      throw new Error('Empty telemetry payload received');
    }
    try {
      return JSON.parse(trimmed) as RawTelemetryInput;
    } catch (err) {
      throw new Error(`Invalid JSON telemetry payload: ${(err as Error).message}`);
    }
  }
  if (payload === null || typeof payload !== 'object') {
    throw new Error('Telemetry payload must be a JSON string or object');
  }
  return payload;
}

/**
 * The transform's single responsibility: raw telemetry in -> processed telemetry + alerts out.
 * Pure and synchronous — no I/O, no Kafka, safe to call per event.
 */
export function handleTelemetryEvent(
  payload: string | RawTelemetryInput,
  context: HandlerContext = {}
): HandleResult {
  const raw = parseRawInput(payload);
  const output = transformTelemetryEvent(raw, {
    workspaceName: context.workspaceName,
    pipelineName: context.pipelineName,
    thresholds: context.thresholds,
  });

  const alerts: AlertEvent[] = output.detectedAnomalies.map((anomaly) => ({
    vehicleId: output.vehicleId,
    registrationNumber: output.registrationNumber,
    recordedAt: output.recordedAt,
    pipelineMetadata: output.pipelineMetadata,
    ...anomaly,
  }));

  return { output, alerts };
}

/**
 * STDIN line-per-event harness — the smallest runnable transform surface
 * (one JSON event per line in, one JSON result per line out).
 */
async function runStdinHarness(): Promise<void> {
  validateEnv();

  const readline = await import('node:readline');
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

  const shutdown = () => {
    rl.close();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  for await (const line of rl) {
    const trimmed = line.trim();
    if (trimmed === '') continue;
    try {
      const result = handleTelemetryEvent(trimmed);
      process.stdout.write(JSON.stringify(result) + '\n');
    } catch (err) {
      process.stderr.write(
        JSON.stringify({ error: (err as Error).message, input: trimmed }) + '\n'
      );
    }
  }
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop() ?? '');

if (invokedDirectly) {
  runStdinHarness().catch((err) => {
    process.stderr.write(
      `[Condense Custom Transform] Fatal startup error: ${(err as Error).message}\n`
    );
    process.exit(1);
  });
}
