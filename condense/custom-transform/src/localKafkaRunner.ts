import 'dotenv/config';
import fs from 'node:fs';
import { Kafka, logLevel, type SASLOptions } from 'kafkajs';
import { handleTelemetryEvent } from './index.js';
import type { RawTelemetryInput } from './transformer.js';

/**
 * LOCAL DEV HARNESS ONLY.
 *
 * This is the standalone KafkaJS consumer/producer loop, kept so the exact
 * input-topic -> transform -> output-topic (+ alerts) topology can be verified
 * against a local Docker Kafka broker without the Condense platform.
 *
 * It is NOT the Condense transform entrypoint. In Condense the platform owns
 * Kafka connectivity (Input/Output connectors); the transform itself is the
 * pure `handleTelemetryEvent` in ./index.ts.
 *
 * Run: npm run dev:kafka
 */

function requireEnv(key: string): string {
    const value = process.env[key];
    if (value === undefined || value.trim() === '') {
        throw new Error(`Missing required environment variable: ${key}`);
    }
    return value;
}

function buildKafkaClient(): Kafka {
    const brokers = (process.env.KAFKA_BROKERS || 'localhost:9092')
        .split(',')
        .map((b) => b.trim())
        .filter(Boolean);

    if (brokers.length === 0) {
        throw new Error('KAFKA_BROKERS must contain at least one broker host:port');
    }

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
    const inputTopic = requireEnv('CONDENSE_INPUT_TOPIC');
    const outputTopic = requireEnv('CONDENSE_OUTPUT_TOPIC');
    const alertsTopic = requireEnv('KAFKA_ALERTS_TOPIC');
    const groupId = process.env.CONDENSE_TRANSFORM_GROUP_ID || 'pulsefleet-condense-transform-group';

    const kafka = buildKafkaClient();
    const consumer = kafka.consumer({ groupId });
    const producer = kafka.producer();

    await producer.connect();
    await consumer.connect();
    await consumer.subscribe({ topic: inputTopic, fromBeginning: false });

    console.log(
        `[Condense Custom Transform | local harness] Listening on "${inputTopic}" -> publishing processed events to "${outputTopic}" (alerts -> "${alertsTopic}")`
    );

    await consumer.run({
        eachMessage: async ({ message }) => {
            if (!message.value) return;
            try {
                const raw = JSON.parse(message.value.toString('utf-8')) as RawTelemetryInput;
                const { output, alerts } = handleTelemetryEvent(raw);

                await producer.send({
                    topic: outputTopic,
                    messages: [
                        {
                            key: output.vehicleId,
                            value: JSON.stringify(output),
                        },
                    ],
                });

                if (alerts.length > 0) {
                    await producer.send({
                        topic: alertsTopic,
                        messages: alerts.map((alert) => ({
                            key: alert.vehicleId,
                            value: JSON.stringify(alert),
                        })),
                    });
                }
            } catch (err) {
                console.error('[Condense Custom Transform | local harness] Failed to process message:', err);
            }
        },
    });

    let shuttingDown = false;
    const shutdown = async (signal: string) => {
        if (shuttingDown) return;
        shuttingDown = true;
        console.log(`[Condense Custom Transform | local harness] Received ${signal}, shutting down...`);
        try {
            await consumer.disconnect();
            await producer.disconnect();
        } catch (err) {
            console.error('[Condense Custom Transform | local harness] Error during shutdown:', err);
        } finally {
            process.exit(0);
        }
    };

    process.on('SIGINT', () => void shutdown('SIGINT'));
    process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

run().catch((err) => {
    console.error('[Condense Custom Transform | local harness] Fatal startup error:', err);
    process.exit(1);
});
