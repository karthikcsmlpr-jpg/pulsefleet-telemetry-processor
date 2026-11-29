import { Router } from 'express';
import { createMissionController } from '../controllers/missionController.js';
import { requireAuth } from '../middleware/auth.js';
import type { AppContext } from '../types/context.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function createMissionRouter(ctx: AppContext): Router {
  const router = Router();
  const controller = createMissionController(ctx);

  router.use(requireAuth);
  router.get('/', asyncHandler(controller.list));
  router.post('/', asyncHandler(controller.create));

  return router;
}
