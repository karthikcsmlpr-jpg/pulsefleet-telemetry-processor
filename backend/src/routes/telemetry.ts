import { Router } from 'express';
import { createTelemetryController } from '../controllers/telemetryController.js';
import { requireAuth } from '../middleware/auth.js';
import type { AppContext } from '../types/context.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function createTelemetryRouter(ctx: AppContext): Router {
  const router = Router();
  const controller = createTelemetryController(ctx);

  router.use(requireAuth);
  router.get('/latest', asyncHandler(controller.latest));
  router.get('/history/:vehicleId', asyncHandler(controller.history));

  return router;
}
