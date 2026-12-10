import { Router } from 'express';
import type { Controllers } from '../container';
import { authRoutes } from './auth.routes';
import { demoRoutes } from './demo.routes';
import { expenseRoutes } from './expense.routes';
import { inviteRoutes } from './invite.routes';
import { memberRoutes } from './member.routes';
import { peopleRoutes } from './people.routes';
import { routeRoutes } from './route.routes';
import { transferRoutes } from './transfer.routes';
import { tripRoutes } from './trip.routes';

export function apiRoutes(controllers: Controllers): Router {
  const router = Router();
  router.get('/health', controllers.system.health);
  router.use(authRoutes(controllers.auth));
  router.use(peopleRoutes(controllers.people));
  router.use(tripRoutes(controllers.trips));
  router.use(inviteRoutes(controllers.invites));
  router.use(memberRoutes(controllers.members));
  router.use(routeRoutes(controllers.route));
  router.use(expenseRoutes(controllers.expenses));
  router.use(transferRoutes(controllers.transfers));
  router.use(demoRoutes(controllers.demo));
  return router;
}
