import fs from 'node:fs';
import { Kafka, logLevel, type Consumer, type SASLOptions } from 'kafkajs';
import { env } from '../../config/env.js';
import type { TelemetryIngestionService } from '../../services/telemetryIngestionService.js';
import type { CondensePipelineStatus, PipelineRuntimeStatus, TelemetryPipelineAdapter } from './types.js';

export interface KafkaAdapterConfig {
  brokers: string[];
  clientId: string;
  groupId: string;
  inputTopic: string;
  outputTopic: string;
  alertsTopic: string;
  securityProtocol: 'PLAINTEXT' | 'SSL' | 'SASL_PLAINTEXT' | 'SASL_SSL';
  saslMechanism: 'PLAIN' | 'SCRAM-SHA-256' | 'SCRAM-SHA-512';
  saslUsername: string;
  saslPassword: string;
  sslRejectUnauthorized: boolean;
  sslCaPath: string;
  condenseWorkspaceName: string;
  condensePipelineName: string;
  condenseIngestMode: 'kafka-output' | 'http-output';
}

export function createDefaultKafkaAdapterConfig(): KafkaAdapterConfig {
  return {
    brokers: env.KAFKA_BROKER_LIST,
    clientId: env.KAFKA_CLIENT_ID,
    groupId: env.KAFKA_GROUP_ID,
    inputTopic: env.KAFKA_INPUT_TOPIC,
    outputTopic: env.KAFKA_OUTPUT_TOPIC,
    alertsTopic: env.KAFKA_ALERTS_TOPIC,
    securityProtocol: env.KAFKA_SECURITY_PROTOCOL,
    saslMechanism: env.KAFKA_SASL_MECHANISM,
    saslUsername: env.KAFKA_SASL_USERNAME,
    saslPassword: env.KAFKA_SASL_PASSWORD,
    sslRejectUnauthorized: env.KAFKA_SSL_REJECT_UNAUTHORIZED !== 'false',
    sslCaPath: env.KAFKA_SSL_CA_PATH,
    condenseWorkspaceName: env.CONDENSE_WORKSPACE_NAME,
    condensePipelineName: env.CONDENSE_PIPELINE_NAME,
    condenseIngestMode: env.CONDENSE_INGEST_MODE,
  };
}

/**
 * Normalizes incoming JSON payloads from either Zeliot Condense Data Utility,
 * Condense Custom Transform, or direct Kafka producers into PulseFleet's canonical shape.
 */
export function normalizeCondensePayload(raw: Record<string, unknown>): Record<string, unknown> {
  return {
    vehicleId: raw.vehicleId ?? raw.vehicle_id,
    registrationNumber: raw.registrationNumber ?? raw.registration_number,
    latitude: typeof raw.latitude === 'string' ? Number(raw.latitude) : raw.latitude,
    longitude: typeof raw.longitude === 'string' ? Number(raw.longitude) : raw.longitude,
    speed: typeof raw.speed === 'string' ? Number(raw.speed) : raw.speed,
    engineTemperature:
      typeof (raw.engineTemperature ?? raw.engine_temperature) === 'string'
        ? Number(raw.engineTemperature ?? raw.engine_temperature)
        : (raw.engineTemperature ?? raw.engine_temperature),
    batteryVoltage:
      typeof (raw.batteryVoltage ?? raw.battery_voltage) === 'string'
        ? Number(raw.batteryVoltage ?? raw.battery_voltage)
        : (raw.batteryVoltage ?? raw.battery_voltage),
    fuelLevel:
      typeof (raw.fuelLevel ?? raw.fuel_level) === 'string'
        ? Number(raw.fuelLevel ?? raw.fuel_level)
        : (raw.fuelLevel ?? raw.fuel_level),
    tirePressure:
      typeof (raw.tirePressure ?? raw.tire_pressure) === 'string'
        ? Number(raw.tirePressure ?? raw.tire_pressure)
        : (raw.tirePressure ?? raw.tire_pressure),
    tirePressures: raw.tirePressures,
    heartbeatStatus: String(raw.heartbeatStatus ?? raw.heartbeat_status ?? 'HEALTHY').toUpperCase(),
    gpsStatus: String(raw.gpsStatus ?? raw.gps_status ?? 'CONNECTED').toUpperCase(),
    missionStatus: String(raw.missionStatus ?? raw.mission_status ?? 'IDLE').toUpperCase(),
    healthScore: raw.healthScore,
    detectedAnomalies: raw.detectedAnomalies,
    recordedAt: raw.recordedAt ?? raw.timestamp,
    pipelineMetadata: raw.pipelineMetadata,
  };
}

export class KafkaCondenseAdapter implements TelemetryPipelineAdapter {
  public readonly name = 'KafkaCondenseAdapter';
  public readonly mode = 'kafka-condense' as const;

  private readonly config: KafkaAdapterConfig;
  private readonly ingestionService: TelemetryIngestionService;
  private kafka: Kafka | null = null;
  private consumer: Consumer | null = null;
  private connected = false;
  private lastError: string | null = null;
  private lastHeartbeatAt: string | null = null;
  private lastCondenseEventAt: string | null = null;
  private eventsFromCondense = 0;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private stopped = false;

  constructor(ingestionService: TelemetryIngestionService, config: KafkaAdapterConfig = createDefaultKafkaAdapterConfig()) {
    this.ingestionService = ingestionService;
    this.config = config;
  }

  private buildKafkaClient(): Kafka {
    const useSsl = this.config.securityProtocol === 'SSL' || this.config.securityProtocol === 'SASL_SSL';
    const useSasl =
      this.config.securityProtocol === 'SASL_PLAINTEXT' || this.config.securityProtocol === 'SASL_SSL';

    const ssl = useSsl
      ? {
          rejectUnauthorized: this.config.sslRejectUnauthorized,
          ca: this.config.sslCaPath ? [fs.readFileSync(this.config.sslCaPath, 'utf-8')] : undefined,
        }
      : undefined;

    let sasl: SASLOptions | undefined;
    if (useSasl) {
      if (!this.config.saslUsername || !this.config.saslPassword) {
        throw new Error('SASL credentials (KAFKA_SASL_USERNAME / KAFKA_SASL_PASSWORD) are required.');
      }
      if (this.config.saslMechanism === 'SCRAM-SHA-256') {
        sasl = {
          mechanism: 'scram-sha-256',
          username: this.config.saslUsername,
          password: this.config.saslPassword,
        };
      } else if (this.config.saslMechanism === 'SCRAM-SHA-512') {
        sasl = {
          mechanism: 'scram-sha-512',
          username: this.config.saslUsername,
          password: this.config.saslPassword,
        };
      } else {
        sasl = {
          mechanism: 'plain',
          username: this.config.saslUsername,
          password: this.config.saslPassword,
        };
      }
    }

    return new Kafka({
      clientId: this.config.clientId,
      brokers: this.config.brokers,
      ssl,
      sasl,
      logLevel: logLevel.WARN,
      retry: {
        initialRetryTime: 500,
        retries: 8,
      },
    });
  }

  public async start(): Promise<void> {
    this.stopped = false;
    await this.connectConsumer();
  }

  private async connectConsumer(): Promise<void> {
    if (this.stopped) return;
    try {
      this.kafka = this.buildKafkaClient();
      this.consumer = this.kafka.consumer({ groupId: this.config.groupId });

      this.consumer.on(this.consumer.events.HEARTBEAT, () => {
        this.lastHeartbeatAt = new Date().toISOString();
        this.connected = true;
        this.lastError = null;
      });

      this.consumer.on(this.consumer.events.CRASH, ({ payload }) => {
        this.connected = false;
        this.lastError = payload.error?.message || 'Kafka consumer crashed';
        this.scheduleReconnect();
      });

      this.consumer.on(this.consumer.events.DISCONNECT, () => {
        this.connected = false;
      });

      await this.consumer.connect();
      await this.consumer.subscribe({ topic: this.config.outputTopic, fromBeginning: false });

      this.connected = true;
      this.lastError = null;
      this.lastHeartbeatAt = new Date().toISOString();

      await this.consumer.run({
        eachMessage: async ({ message }) => {
          if (!message.value) return;
          try {
            const rawJson = JSON.parse(message.value.toString('utf-8')) as Record<string, unknown>;
            const normalized = normalizeCondensePayload(rawJson);
            const hasCondenseMeta =
              typeof normalized.pipelineMetadata === 'object' &&
              normalized.pipelineMetadata !== null &&
              String((normalized.pipelineMetadata as Record<string, unknown>).source ?? '')
                .toLowerCase()
                .includes('condense');

            const sourceLabel = hasCondenseMeta ? 'condense-kafka' : 'kafka-output-topic';
            await this.ingestionService.ingestTelemetry(normalized, sourceLabel);
            this.eventsFromCondense += 1;
            this.lastCondenseEventAt = new Date().toISOString();
          } catch (err) {
            this.ingestionService.recordValidationFailure();
            this.lastError = err instanceof Error ? err.message : 'Failed to parse/ingest Kafka message';
          }
        },
      });
    } catch (err) {
      this.connected = false;
      this.lastError = err instanceof Error ? err.message : 'Unable to connect to Kafka broker';
      console.error(`[KafkaCondenseAdapter] Connection failed: ${this.lastError}. Retrying in 10s...`);
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.stopped || this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.connectConsumer();
    }, 10_000);
  }

  public recordHttpIngest(): void {
    this.eventsFromCondense += 1;
    this.lastCondenseEventAt = new Date().toISOString();
  }

  public async stop(): Promise<void> {
    this.stopped = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.consumer) {
      await this.consumer.disconnect().catch(() => {});
    }
    this.connected = false;
  }

  public getStatus(): PipelineRuntimeStatus {
    let condenseStatus: CondensePipelineStatus = 'awaiting_pipeline_events';
    if (this.config.condenseIngestMode === 'http-output' && this.eventsFromCondense > 0) {
      condenseStatus = 'receiving_via_http_output';
    } else if (!this.connected) {
      condenseStatus = 'kafka_disconnected';
    } else if (this.eventsFromCondense > 0) {
      condenseStatus = 'receiving_from_output_topic';
    }

    return {
      mode: this.mode,
      adapterName: this.name,
      kafka: {
        enabled: true,
        connected: this.connected,
        brokers: this.config.brokers,
        inputTopic: this.config.inputTopic,
        outputTopic: this.config.outputTopic,
        alertsTopic: this.config.alertsTopic,
        groupId: this.config.groupId,
        securityProtocol: this.config.securityProtocol,
        lastError: this.lastError,
        lastHeartbeatAt: this.lastHeartbeatAt,
      },
      condense: {
        workspaceName: this.config.condenseWorkspaceName,
        pipelineName: this.config.condensePipelineName,
        ingestMode: this.config.condenseIngestMode,
        status: condenseStatus,
        lastCondenseEventAt: this.lastCondenseEventAt,
        eventsFromCondense: this.eventsFromCondense,
      },
    };
  }
}
