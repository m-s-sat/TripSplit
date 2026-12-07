import { Router } from 'express';
import type { TransferController } from '../controllers/transfer.controller';

export function transferRoutes(controller: TransferController): Router {
  const router = Router();
  router.post('/trips/:tripId/transfers', controller.record);
  router.delete('/trips/:tripId/transfers/:transferId', controller.remove);
  return router;
}
