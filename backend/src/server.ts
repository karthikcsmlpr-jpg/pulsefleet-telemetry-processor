import http from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { loadAlertThresholds } from './config/thresholds.js';
import { getPrismaClient } from './db/prisma.js';
import { createPipelineAdapter } from './integrations/condense/pipelineFactory.js';
import { createRealtimeServer } from './realtime/socket.js';
import { AlertEngineService } from './services/alertEngine.js';
import { getFleetStats } from './services/fleetStatsService.js';
import { TelemetryIngestionService } from './services/telemetryIngestionService.js';

async function bootstrap(): Promise<void> {
  const startedAt = Date.now();
  const prisma = getPrismaClient();
  const thresholds = loadAlertThresholds();
  const alertEngine = new AlertEngineService(thresholds);

  const server = http.createServer();
  const { emitter } = createRealtimeServer(server, env.CORS_ORIGIN);

  const ingestionService = new TelemetryIngestionService(prisma, alertEngine, emitter);
  const pipelineAdapter = createPipelineAdapter(ingestionService);

  const app = createApp({
    prisma,
    emitter,
    alertEngine,
    ingestionService,
    pipelineAdapter,
    startedAt,
  });

  server.on('request', app);

  await pipelineAdapter.start();

  // Periodic watchdog to detect offline vehicles and broadcast live fleet stats
  const watchdogTimer = setInterval(() => {
    void (async () => {
      try {
        await alertEngine.checkOfflineVehicles(prisma, emitter);
        const stats = await getFleetStats(prisma);
        emitter.emitFleetStats(stats);
        emitter.emitSystemStatus({
          telemetryMode: pipelineAdapter.mode,
          pipeline: pipelineAdapter.getStatus(),
          ingestion: ingestionService.getStats(),
        });
      } catch (err) {
        console.error('[Watchdog] Cycle error:', err);
      }
    })();
  }, thresholds.watchdogIntervalMs);

  server.listen(env.PORT, () => {
    console.log(`[PulseFleet Backend] Listening on http://localhost:${env.PORT}`);
    console.log(`[PulseFleet Backend] Telemetry Mode: ${env.TELEMETRY_MODE}`);
    console.log(`[PulseFleet Backend] Pipeline Adapter: ${pipelineAdapter.name}`);
  });

  const shutdown = async () => {
    console.log('[PulseFleet Backend] Shutting down gracefully...');
    clearInterval(watchdogTimer);
    await pipelineAdapter.stop();
    server.close();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

bootstrap().catch((err) => {
  console.error('[PulseFleet Backend] Fatal startup error:', err);
  process.exit(1);
});
