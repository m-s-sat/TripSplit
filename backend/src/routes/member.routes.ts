import { Router } from 'express';
import type { MemberController } from '../controllers/member.controller';

export function memberRoutes(controller: MemberController): Router {
  const router = Router();
  router.post('/trips/:tripId/members', controller.add);
  router.patch('/trips/:tripId/members/:memberId', controller.update);
  router.post('/trips/:tripId/members/:memberId/rejoin', controller.rejoin);
  return router;
}
