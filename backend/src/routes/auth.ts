import { Router } from 'express';
import { createAuthController } from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import type { AppContext } from '../types/context.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function createAuthRouter(ctx: AppContext): Router {
  const router = Router();
  const controller = createAuthController(ctx);

  router.post('/login', asyncHandler(controller.login));
  router.post('/register', asyncHandler(controller.register));
  router.get('/me', requireAuth, asyncHandler(controller.me));

  return router;
}
