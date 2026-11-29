import { Router } from 'express';
import { createMaintenanceController } from '../controllers/maintenanceController.js';
import { requireAuth } from '../middleware/auth.js';
import type { AppContext } from '../types/context.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function createMaintenanceRouter(ctx: AppContext): Router {
  const router = Router();
  const controller = createMaintenanceController(ctx);

  router.use(requireAuth);
  router.get('/', asyncHandler(controller.list));
  router.post('/', asyncHandler(controller.create));
  router.patch('/:id', asyncHandler(controller.update));

  return router;
}
