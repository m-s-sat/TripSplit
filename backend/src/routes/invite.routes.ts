import { Router } from 'express';
import type { InviteController } from '../controllers/invite.controller';

export function inviteRoutes(controller: InviteController): Router {
  const router = Router();
  router.get('/join/:code', controller.preview);
  router.post('/join/:code', controller.join);
  router.post('/trips/:tripId/invites/email', controller.emailInvite);
  return router;
}
