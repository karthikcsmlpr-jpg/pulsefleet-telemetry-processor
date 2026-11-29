import { env } from '../../config/env.js';
import type { TelemetryIngestionService } from '../../services/telemetryIngestionService.js';
import { KafkaCondenseAdapter } from './kafkaCondenseAdapter.js';
import { LocalSimulationAdapter } from './localSimulationAdapter.js';
import type { TelemetryPipelineAdapter } from './types.js';

export function createPipelineAdapter(
  ingestionService: TelemetryIngestionService,
  modeOverride?: 'kafka-condense' | 'local-simulation'
): TelemetryPipelineAdapter {
  const mode = modeOverride ?? env.TELEMETRY_MODE;
  if (mode === 'kafka-condense') {
    return new KafkaCondenseAdapter(ingestionService);
  }
  return new LocalSimulationAdapter();
}
