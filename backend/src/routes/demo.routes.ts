import { Router } from 'express';
import type { DemoController } from '../controllers/demo.controller';

export function demoRoutes(controller: DemoController): Router {
  const router = Router();
  router.post('/demo/start', controller.start);
  return router;
}
