import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { Kafka, logLevel, type Producer, type SASLOptions } from 'kafkajs';
import { FleetSimulator, type TelemetryEvent } from './fleetSimulator.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export interface TelemetryPublisher {
  connect(): Promise<void>;
  publishBatch(events: TelemetryEvent[]): Promise<void>;
  disconnect(): Promise<void>;
}

export class KafkaTelemetryPublisher implements TelemetryPublisher {
  private readonly producer: Producer;
  private readonly topic: string;

  constructor() {
    const brokers = (process.env.KAFKA_BROKERS || 'localhost:9092')
      .split(',')
      .map((b) => b.trim())
      .filter(Boolean);

    const protocol = (process.env.KAFKA_SECURITY_PROTOCOL || 'PLAINTEXT').toUpperCase();
    const useSsl = protocol === 'SSL' || protocol === 'SASL_SSL';
    const useSasl = protocol === 'SASL_PLAINTEXT' || protocol === 'SASL_SSL';

    const ssl = useSsl
      ? {
          rejectUnauthorized: process.env.KAFKA_SSL_REJECT_UNAUTHORIZED !== 'false',
          ca: process.env.KAFKA_SSL_CA_PATH
            ? [fs.readFileSync(process.env.KAFKA_SSL_CA_PATH, 'utf-8')]
            : undefined,
        }
      : undefined;

    let sasl: SASLOptions | undefined;
    if (useSasl) {
      const username = process.env.KAFKA_SASL_USERNAME;
      const password = process.env.KAFKA_SASL_PASSWORD;
      const mechanism = (process.env.KAFKA_SASL_MECHANISM || 'PLAIN').toLowerCase();
      if (!username || !password) {
        throw new Error('KAFKA_SASL_USERNAME and KAFKA_SASL_PASSWORD are required for SASL authentication.');
      }
      if (mechanism === 'scram-sha-256') sasl = { mechanism: 'scram-sha-256', username, password };
      else if (mechanism === 'scram-sha-512') sasl = { mechanism: 'scram-sha-512', username, password };
      else sasl = { mechanism: 'plain', username, password };
    }

    const kafka = new Kafka({
      clientId: `${process.env.KAFKA_CLIENT_ID || 'pulsefleet'}-simulator`,
      brokers,
      ssl,
      sasl,
      logLevel: logLevel.WARN,
      retry: { initialRetryTime: 400, retries: 10 },
    });

    this.producer = kafka.producer();
    this.topic = process.env.KAFKA_INPUT_TOPIC || 'pulsefleet.telemetry.raw';
  }

  public async connect(): Promise<void> {
    await this.producer.connect();
    console.log(`[Simulator:Kafka] Connected Kafka producer -> topic "${this.topic}"`);
  }

  public async publishBatch(events: TelemetryEvent[]): Promise<void> {
    if (events.length === 0) return;
    await this.producer.send({
      topic: this.topic,
      messages: events.map((event) => ({
        key: event.vehicleId,
        value: JSON.stringify(event),
      })),
    });
  }

  public async disconnect(): Promise<void> {
    await this.producer.disconnect();
  }
}

export class LocalHttpDevPublisher implements TelemetryPublisher {
  private readonly endpoint: string;

  constructor() {
    const baseUrl = (process.env.SIMULATOR_BACKEND_URL || 'http://localhost:4000').replace(/\/+$/, '');
    this.endpoint = `${baseUrl}/api/dev/simulation/telemetry`;
  }

  public async connect(): Promise<void> {
    console.warn('========================================================================');
    console.warn('[Simulator:LOCAL-HTTP] Running in LOCAL DEVELOPMENT SIMULATION MODE.');
    console.warn(`[Simulator:LOCAL-HTTP] Posting directly to ${this.endpoint}`);
    console.warn('[Simulator:LOCAL-HTTP] This mode bypasses Apache Kafka and Condense.');
    console.warn('========================================================================');
  }

  public async publishBatch(events: TelemetryEvent[]): Promise<void> {
    await Promise.all(
      events.map(async (event) => {
        const res = await fetch(this.endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(event),
        });
        if (!res.ok) {
          const text = await res.text();
          throw new Error(`HTTP ${res.status} from ${this.endpoint}: ${text}`);
        }
      })
    );
  }

  public async disconnect(): Promise<void> {}
}

async function main(): Promise<void> {
  const mode = (process.env.SIMULATOR_MODE || 'local-http').toLowerCase();
  const intervalMs = Math.max(1000, Math.min(2000, Number(process.env.SIMULATOR_INTERVAL_MS ?? 1500)));
  const vehicleCount = Math.max(10, Number(process.env.SIMULATOR_VEHICLE_COUNT ?? 12));
  const anomalyProbability = Number(process.env.SIMULATOR_ANOMALY_PROBABILITY ?? 0.14);

  const simulator = new FleetSimulator({ vehicleCount, anomalyProbability });

  // Seed a visible anomaly pair shortly after startup so demo operators see both normal and abnormal flows
  simulator.injectScenario('AMB-104', 'ENGINE_OVERHEAT', 12);
  simulator.injectScenario('AMB-106', 'LOW_FUEL', 15);

  const publisher: TelemetryPublisher =
    mode === 'kafka' ? new KafkaTelemetryPublisher() : new LocalHttpDevPublisher();

  await publisher.connect();
  console.log(`[Simulator] Emitting ${vehicleCount} ambulances every ${intervalMs}ms (mode=${mode})`);

  let tickNumber = 0;
  const timer = setInterval(() => {
    void (async () => {
      try {
        tickNumber += 1;
        const events = simulator.step();
        await publisher.publishBatch(events);
        if (tickNumber % 10 === 0) {
          console.log(`[Simulator] Tick #${tickNumber}: emitted ${events.length}/${vehicleCount} vehicle events`);
        }
      } catch (err) {
        console.error('[Simulator] Publish error:', err instanceof Error ? err.message : err);
      }
    })();
  }, intervalMs);

  const shutdown = async () => {
    clearInterval(timer);
    await publisher.disconnect();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

main().catch((err) => {
  console.error('[Simulator] Fatal error:', err);
  process.exit(1);
});
