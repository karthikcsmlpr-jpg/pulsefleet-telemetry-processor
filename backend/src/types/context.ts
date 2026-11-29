import type { PrismaClient } from '@prisma/client';
import type { TelemetryPipelineAdapter } from '../integrations/condense/types.js';
import type { RealtimeEmitter } from '../realtime/socket.js';
import type { AlertEngineService } from '../services/alertEngine.js';
import type { TelemetryIngestionService } from '../services/telemetryIngestionService.js';

export interface AppContext {
  prisma: PrismaClient;
  emitter: RealtimeEmitter;
  alertEngine: AlertEngineService;
  ingestionService: TelemetryIngestionService;
  pipelineAdapter: TelemetryPipelineAdapter;
  startedAt: number;
}
