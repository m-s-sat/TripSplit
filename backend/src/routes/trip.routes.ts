import { Router } from 'express';
import type { TripController } from '../controllers/trip.controller';

export function tripRoutes(controller: TripController): Router {
  const router = Router();
  router.get('/me/trips', controller.history);
  router.get('/trips', controller.list);
  router.post('/trips', controller.create);
  router.get('/trips/:tripId', controller.get);
  router.patch('/trips/:tripId', controller.update);
  router.delete('/trips/:tripId', controller.remove);
  router.post('/trips/:tripId/exit', controller.exit);
  router.post('/trips/:tripId/close', controller.close);
  router.post('/trips/:tripId/reopen', controller.reopen);
  router.get('/trips/:tripId/report', controller.report);
  return router;
}
