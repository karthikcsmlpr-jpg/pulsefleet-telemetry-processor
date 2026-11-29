import { env } from '../../config/env.js';
import type { PipelineRuntimeStatus, TelemetryPipelineAdapter } from './types.js';

/**
 * Explicit development-only pipeline adapter used when TELEMETRY_MODE=local-simulation.
 * Never claims Kafka or Condense connectivity.
 */
export class LocalSimulationAdapter implements TelemetryPipelineAdapter {
  public readonly name = 'LocalSimulationAdapter';
  public readonly mode = 'local-simulation' as const;

  public async start(): Promise<void> {
    console.warn(
      '[PulseFleet] Running in LOCAL DEVELOPMENT SIMULATION mode (TELEMETRY_MODE=local-simulation). Kafka and Condense streaming are NOT active.'
    );
  }

  public async stop(): Promise<void> {
    // No external consumer connections to close
  }

  public getStatus(): PipelineRuntimeStatus {
    return {
      mode: this.mode,
      adapterName: this.name,
      kafka: {
        enabled: false,
        connected: false,
        brokers: env.KAFKA_BROKER_LIST,
        inputTopic: env.KAFKA_INPUT_TOPIC,
        outputTopic: env.KAFKA_OUTPUT_TOPIC,
        alertsTopic: env.KAFKA_ALERTS_TOPIC,
        groupId: env.KAFKA_GROUP_ID,
        securityProtocol: env.KAFKA_SECURITY_PROTOCOL,
        lastError: 'Disabled because TELEMETRY_MODE=local-simulation',
        lastHeartbeatAt: null,
      },
      condense: {
        workspaceName: env.CONDENSE_WORKSPACE_NAME,
        pipelineName: env.CONDENSE_PIPELINE_NAME,
        ingestMode: env.CONDENSE_INGEST_MODE,
        status: 'local_simulation_mode_disabled',
        lastCondenseEventAt: null,
        eventsFromCondense: 0,
      },
    };
  }
}
