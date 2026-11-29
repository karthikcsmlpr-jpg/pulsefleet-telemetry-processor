import { Router } from 'express';
import { createAmbulanceController } from '../controllers/ambulanceController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import type { AppContext } from '../types/context.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function createAmbulanceRouter(ctx: AppContext): Router {
  const router = Router();
  const controller = createAmbulanceController(ctx);

  router.use(requireAuth);
  router.get('/', asyncHandler(controller.list));
  router.post('/', requireRole('ADMIN', 'DISPATCHER'), asyncHandler(controller.register));
  router.get('/:id', asyncHandler(controller.getOne));
  router.patch('/:id', requireRole('ADMIN', 'DISPATCHER', 'MAINTENANCE'), asyncHandler(controller.update));

  return router;
}
