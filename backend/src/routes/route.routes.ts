import { Router } from 'express';
import type { RouteController } from '../controllers/route.controller';

export function routeRoutes(controller: RouteController): Router {
  const router = Router();
  router.post('/trips/:tripId/stops', controller.addStop);
  router.patch('/trips/:tripId/stops/:stopId', controller.updateStop);
  router.post('/trips/:tripId/stops/:stopId/move', controller.moveStop);
  router.delete('/trips/:tripId/stops/:stopId', controller.removeStop);
  router.put('/trips/:tripId/route/order', controller.reorder);
  router.put('/trips/:tripId/legs', controller.setLeg);
  return router;
}
