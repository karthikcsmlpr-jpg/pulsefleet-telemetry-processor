import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createAlertRouter } from './routes/alerts.js';
import { createAmbulanceRouter } from './routes/ambulances.js';
import { createAuthRouter } from './routes/auth.js';
import { createMaintenanceRouter } from './routes/maintenance.js';
import { createMissionRouter } from './routes/missions.js';
import { createSystemRouter } from './routes/system.js';
import { createTelemetryRouter } from './routes/telemetry.js';
import type { AppContext } from './types/context.js';

export function createApp(ctx: AppContext): Express {
  const app = express();

  const corsOrigins = env.CORS_ORIGIN.split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(helmet());
  app.use(
    cors({
      origin: corsOrigins.length > 0 ? corsOrigins : '*',
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  if (env.NODE_ENV !== 'test') {
    app.use(morgan('short'));
  }

  app.get('/', (_req, res) => {
    res.json({
      service: 'PulseFleet Backend API',
      status: 'running',
      telemetryMode: ctx.pipelineAdapter.mode,
      healthEndpoint: '/api/system/health',
    });
  });

  app.use('/api/auth', createAuthRouter(ctx));
  app.use('/api/ambulances', createAmbulanceRouter(ctx));
  app.use('/api/telemetry', createTelemetryRouter(ctx));
  app.use('/api/alerts', createAlertRouter(ctx));
  app.use('/api/maintenance', createMaintenanceRouter(ctx));
  app.use('/api/missions', createMissionRouter(ctx));
  app.use('/api', createSystemRouter(ctx));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
