import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import { checkDatabaseHealth } from '../db/prisma.js';
import { KafkaCondenseAdapter, normalizeCondensePayload } from '../integrations/condense/kafkaCondenseAdapter.js';
import { AppError } from '../middleware/errorHandler.js';
import { getFleetStats } from '../services/fleetStatsService.js';
import type { AppContext } from '../types/context.js';

export function createSystemController(ctx: AppContext) {
  return {
    async fleetStats(_req: Request, res: Response): Promise<void> {
      const stats = await getFleetStats(ctx.prisma);
      res.json(stats);
    },

    async health(_req: Request, res: Response): Promise<void> {
      const dbHealth = await checkDatabaseHealth(ctx.prisma);
      const pipelineStatus = ctx.pipelineAdapter.getStatus();
      const ingestionStats = ctx.ingestionService.getStats();

      const overallStatus = !dbHealth.connected
        ? 'degraded'
        : pipelineStatus.mode === 'kafka-condense' && !pipelineStatus.kafka.connected
          ? 'degraded'
          : 'healthy';

      res.status(dbHealth.connected ? 200 : 503).json({
        status: overallStatus,
        service: 'pulsefleet-backend',
        environment: env.NODE_ENV,
        uptimeSeconds: Math.round((Date.now() - ctx.startedAt) / 1000),
        timestamp: new Date().toISOString(),
        telemetryMode: pipelineStatus.mode,
        database: {
          provider: 'postgresql',
          ...dbHealth,
        },
        kafka: pipelineStatus.kafka,
        condense: pipelineStatus.condense,
        ingestion: ingestionStats,
        thresholds: ctx.alertEngine.thresholds,
      });
    },

    /**
     * Optional webhook endpoint for Zeliot Condense's HTTP Output Connector.
     * Secured with CONDENSE_WEBHOOK_SECRET when configured.
     */
    async ingestFromCondenseHttp(req: Request, res: Response): Promise<void> {
      const configuredSecret = env.CONDENSE_WEBHOOK_SECRET.trim();
      if (!configuredSecret || configuredSecret.startsWith('CHANGE_ME')) {
        throw new AppError(
          503,
          'CONDENSE_WEBHOOK_SECRET is not configured on the backend. Configure a strong secret before using HTTP Output ingestion.'
        );
      }

      const providedSecret = req.headers['x-condense-secret'];
      if (providedSecret !== configuredSecret) {
        throw new AppError(401, 'Invalid Condense webhook secret.');
      }

      const normalized = normalizeCondensePayload((req.body ?? {}) as Record<string, unknown>);
      const result = await ctx.ingestionService.ingestTelemetry(normalized, 'condense-http-output');

      if (ctx.pipelineAdapter instanceof KafkaCondenseAdapter) {
        ctx.pipelineAdapter.recordHttpIngest();
      }

      res.status(202).json({
        accepted: true,
        sourcePipeline: 'condense-http-output',
        vehicleId: result.telemetry.vehicleId,
        healthScore: result.telemetry.healthScore,
        alertSummary: result.alertSummary,
      });
    },

    /**
     * Development-only local simulator endpoint. Strictly disabled in kafka-condense mode
     * so local simulation can never masquerade as real Kafka/Condense streaming.
     */
    async ingestLocalSimulation(req: Request, res: Response): Promise<void> {
      if (ctx.pipelineAdapter.mode !== 'local-simulation') {
        throw new AppError(
          403,
          'Local simulation ingestion endpoint is disabled while TELEMETRY_MODE=kafka-condense. Publish to KAFKA_INPUT_TOPIC instead.'
        );
      }

      const normalized = normalizeCondensePayload((req.body ?? {}) as Record<string, unknown>);
      const result = await ctx.ingestionService.ingestTelemetry(normalized, 'local-simulation');

      res.status(202).json({
        accepted: true,
        mode: 'local-simulation',
        warning: 'LOCAL DEVELOPMENT SIMULATION DATA - NOT KAFKA OR CONDENSE',
        vehicleId: result.telemetry.vehicleId,
        healthScore: result.telemetry.healthScore,
        alertSummary: result.alertSummary,
      });
    },
  };
}
