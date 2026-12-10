import { Router } from 'express';
import type { InvitationController } from '../controllers/invitation.controller';

export function invitationRoutes(controller: InvitationController): Router {
  const router = Router();
  router.post('/trips/:tripId/invitations', controller.create);
  router.delete('/trips/:tripId/invitations/:invitationId', controller.cancel);
  router.get('/invitations', controller.mine);
  router.post('/invitations/:invitationId/accept', controller.accept);
  router.post('/invitations/:invitationId/decline', controller.decline);
  return router;
}
