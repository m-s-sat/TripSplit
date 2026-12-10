import { Router } from 'express';
import type { PeopleController } from '../controllers/people.controller';

export function peopleRoutes(controller: PeopleController): Router {
  const router = Router();
  router.get('/users/search', controller.search);
  return router;
}
