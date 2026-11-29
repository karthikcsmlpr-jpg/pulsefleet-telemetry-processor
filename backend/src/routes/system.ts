import { Router } from 'express';
import { createSystemController } from '../controllers/systemController.js';
import { requireAuth } from '../middleware/auth.js';
import type { AppContext } from '../types/context.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function createSystemRouter(ctx: AppContext): Router {
  const router = Router();
  const controller = createSystemController(ctx);

  router.get('/stats/fleet', requireAuth, asyncHandler(controller.fleetStats));
  router.get('/system/health', asyncHandler(controller.health));
  router.post('/pipeline/condense/ingest', asyncHandler(controller.ingestFromCondenseHttp));
  router.post('/dev/simulation/telemetry', asyncHandler(controller.ingestLocalSimulation));

  return router;
}
