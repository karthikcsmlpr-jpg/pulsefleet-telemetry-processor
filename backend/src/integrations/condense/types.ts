export type TelemetryMode = 'kafka-condense' | 'local-simulation';

export type CondensePipelineStatus =
  | 'receiving_from_output_topic'
  | 'receiving_via_http_output'
  | 'awaiting_pipeline_events'
  | 'kafka_disconnected'
  | 'local_simulation_mode_disabled';

export interface PipelineRuntimeStatus {
  mode: TelemetryMode;
  adapterName: string;
  kafka: {
    enabled: boolean;
    connected: boolean;
    brokers: string[];
    inputTopic: string;
    outputTopic: string;
    alertsTopic: string;
    groupId: string;
    securityProtocol: string;
    lastError: string | null;
    lastHeartbeatAt: string | null;
  };
  condense: {
    workspaceName: string;
    pipelineName: string;
    ingestMode: 'kafka-output' | 'http-output';
    status: CondensePipelineStatus;
    lastCondenseEventAt: string | null;
    eventsFromCondense: number;
  };
}

export interface TelemetryPipelineAdapter {
  readonly name: string;
  readonly mode: TelemetryMode;
  start(): Promise<void>;
  stop(): Promise<void>;
  getStatus(): PipelineRuntimeStatus;
}
