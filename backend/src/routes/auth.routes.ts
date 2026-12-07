import { Router } from 'express';
import type { AuthController } from '../controllers/auth.controller';

export function authRoutes(controller: AuthController): Router {
  const router = Router();
  router.post('/auth/guest', controller.guest);
  router.get('/me', controller.me);
  router.patch('/me', controller.updateMe);
  return router;
}
