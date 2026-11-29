import { describe, expect, it } from 'vitest';
import { KafkaCondenseAdapter } from '../src/integrations/condense/kafkaCondenseAdapter.js';
import { LocalSimulationAdapter } from '../src/integrations/condense/localSimulationAdapter.js';
import { createPipelineAdapter } from '../src/integrations/condense/pipelineFactory.js';
import { NoopRealtimeEmitter } from '../src/realtime/socket.js';
import { AlertEngineService } from '../src/services/alertEngine.js';
import { TelemetryIngestionService } from '../src/services/telemetryIngestionService.js';
import { createInMemoryPrisma } from './helpers/mockPrisma.js';

describe('Condense Pipeline Adapters', () => {
  it('reports local simulation mode honestly without pretending Kafka/Condense are connected', async () => {
    const { prisma } = createInMemoryPrisma();
    const ingestion = new TelemetryIngestionService(prisma, new AlertEngineService(), new NoopRealtimeEmitter());
    const adapter = createPipelineAdapter(ingestion, 'local-simulation');

    expect(adapter).toBeInstanceOf(LocalSimulationAdapter);
    await adapter.start();

    const status = adapter.getStatus();
    expect(status.mode).toBe('local-simulation');
    expect(status.kafka.enabled).toBe(false);
    expect(status.kafka.connected).toBe(false);
    expect(status.condense.status).toBe('local_simulation_mode_disabled');
    expect(status.condense.eventsFromCondense).toBe(0);
  });

  it('creates KafkaCondenseAdapter in kafka-condense mode and tracks HTTP Output fallback ingest', () => {
    const { prisma } = createInMemoryPrisma();
    const ingestion = new TelemetryIngestionService(prisma, new AlertEngineService(), new NoopRealtimeEmitter());
    const adapter = createPipelineAdapter(ingestion, 'kafka-condense');

    expect(adapter).toBeInstanceOf(KafkaCondenseAdapter);
    const initial = adapter.getStatus();
    expect(initial.mode).toBe('kafka-condense');
    expect(initial.kafka.enabled).toBe(true);
    expect(initial.kafka.connected).toBe(false);
    expect(initial.condense.status).toBe('kafka_disconnected');

    (adapter as KafkaCondenseAdapter).recordHttpIngest();
    expect(adapter.getStatus().condense.eventsFromCondense).toBe(1);
  });
});
