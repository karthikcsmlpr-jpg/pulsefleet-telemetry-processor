import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load root .env first, then backend/.env if present
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env'), override: false });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  TELEMETRY_MODE: z.enum(['kafka-condense', 'local-simulation']).default('local-simulation'),
  DATABASE_URL: z.string().default(''),
  JWT_SECRET: z.string().default(''),
  JWT_EXPIRES_IN: z.string().default('12h'),
  CONDENSE_WEBHOOK_SECRET: z.string().default(''),

  KAFKA_BROKERS: z.string().default('localhost:9092'),
  KAFKA_CLIENT_ID: z.string().default('pulsefleet-platform'),
  KAFKA_GROUP_ID: z.string().default('pulsefleet-backend-consumer'),
  KAFKA_INPUT_TOPIC: z.string().default('pulsefleet.telemetry.raw'),
  KAFKA_OUTPUT_TOPIC: z.string().default('pulsefleet.telemetry.processed'),
  KAFKA_ALERTS_TOPIC: z.string().default('pulsefleet.alerts.events'),
  KAFKA_SECURITY_PROTOCOL: z
    .enum(['PLAINTEXT', 'SSL', 'SASL_PLAINTEXT', 'SASL_SSL'])
    .default('PLAINTEXT'),
  KAFKA_SASL_MECHANISM: z.enum(['PLAIN', 'SCRAM-SHA-256', 'SCRAM-SHA-512']).default('PLAIN'),
  KAFKA_SASL_USERNAME: z.string().default(''),
  KAFKA_SASL_PASSWORD: z.string().default(''),
  KAFKA_SSL_REJECT_UNAUTHORIZED: z.string().default('true'),
  KAFKA_SSL_CA_PATH: z.string().default(''),

  CONDENSE_WORKSPACE_NAME: z.string().default('pulsefleet-dev'),
  CONDENSE_PIPELINE_NAME: z.string().default('ambulance-telemetry-pipeline'),
  CONDENSE_INGEST_MODE: z.enum(['kafka-output', 'http-output']).default('kafka-output'),
});

const parsed = envSchema.parse(process.env);

function resolveJwtSecret(rawSecret: string, nodeEnv: string): string {
  const trimmed = rawSecret.trim();
  const isPlaceholder = !trimmed || trimmed.startsWith('CHANGE_ME');
  if (isPlaceholder) {
    if (nodeEnv === 'production') {
      throw new Error('JWT_SECRET must be set to a strong non-placeholder secret in production.');
    }
    // Ephemeral process-local secret for non-production runs when JWT_SECRET is not configured yet
    return crypto.randomBytes(32).toString('hex');
  }
  return trimmed;
}

export const env = {
  ...parsed,
  JWT_SECRET: resolveJwtSecret(parsed.JWT_SECRET, parsed.NODE_ENV),
  KAFKA_BROKER_LIST: parsed.KAFKA_BROKERS.split(',')
    .map((b) => b.trim())
    .filter(Boolean),
};
