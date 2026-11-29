import { Router } from 'express';
import { createAlertController } from '../controllers/alertController.js';
import { requireAuth } from '../middleware/auth.js';
import type { AppContext } from '../types/context.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function createAlertRouter(ctx: AppContext): Router {
  const router = Router();
  const controller = createAlertController(ctx);

  router.use(requireAuth);
  router.get('/', asyncHandler(controller.list));
  router.get('/active', asyncHandler(controller.active));
  router.post('/:id/acknowledge', asyncHandler(controller.acknowledge));
  router.post('/:id/resolve', asyncHandler(controller.resolve));

  return router;
}
