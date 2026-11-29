import 'dotenv/config';
import fs from 'node:fs';
import { Kafka, logLevel, type SASLOptions } from 'kafkajs';
import { transformTelemetryEvent, type RawTelemetryInput } from './transformer.js';

function buildKafkaClient(): Kafka {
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
      throw new Error('KAFKA_SASL_USERNAME and KAFKA_SASL_PASSWORD are required for SASL protocols.');
    }
    if (mechanism === 'scram-sha-256') {
      sasl = { mechanism: 'scram-sha-256', username, password };
    } else if (mechanism === 'scram-sha-512') {
      sasl = { mechanism: 'scram-sha-512', username, password };
    } else {
      sasl = { mechanism: 'plain', username, password };
    }
  }

  return new Kafka({
    clientId: `${process.env.KAFKA_CLIENT_ID || 'pulsefleet'}-condense-transform`,
    brokers,
    ssl,
    sasl,
    logLevel: logLevel.WARN,
    retry: {
      initialRetryTime: 300,
      retries: 10,
    },
  });
}

async function run(): Promise<void> {
  const inputTopic = process.env.CONDENSE_INPUT_TOPIC || process.env.KAFKA_INPUT_TOPIC || 'pulsefleet.telemetry.raw';
  const outputTopic =
    process.env.CONDENSE_OUTPUT_TOPIC || process.env.KAFKA_OUTPUT_TOPIC || 'pulsefleet.telemetry.processed';
  const alertsTopic = process.env.KAFKA_ALERTS_TOPIC || 'pulsefleet.alerts.events';
  const groupId = process.env.CONDENSE_TRANSFORM_GROUP_ID || 'pulsefleet-condense-transform-group';

  const kafka = buildKafkaClient();
  const consumer = kafka.consumer({ groupId });
  const producer = kafka.producer();

  await producer.connect();
  await consumer.connect();
  await consumer.subscribe({ topic: inputTopic, fromBeginning: false });

  console.log(
    `[Condense Custom Transform] Listening on "${inputTopic}" -> publishing processed events to "${outputTopic}"`
  );

  await consumer.run({
    eachMessage: async ({ message }) => {
      if (!message.value) return;
      try {
        const raw = JSON.parse(message.value.toString('utf-8')) as RawTelemetryInput;
        const processed = transformTelemetryEvent(raw);

        await producer.send({
          topic: outputTopic,
          messages: [
            {
              key: processed.vehicleId,
              value: JSON.stringify(processed),
            },
          ],
        });

        if (processed.detectedAnomalies.length > 0) {
          await producer.send({
            topic: alertsTopic,
            messages: processed.detectedAnomalies.map((anomaly) => ({
              key: processed.vehicleId,
              value: JSON.stringify({
                vehicleId: processed.vehicleId,
                registrationNumber: processed.registrationNumber,
                recordedAt: processed.recordedAt,
                pipelineMetadata: processed.pipelineMetadata,
                ...anomaly,
              }),
            })),
          });
        }
      } catch (err) {
        console.error('[Condense Custom Transform] Failed to process message:', err);
      }
    },
  });

  const shutdown = async () => {
    console.log('[Condense Custom Transform] Shutting down...');
    await consumer.disconnect();
    await producer.disconnect();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

run().catch((err) => {
  console.error('[Condense Custom Transform] Fatal startup error:', err);
  process.exit(1);
});
