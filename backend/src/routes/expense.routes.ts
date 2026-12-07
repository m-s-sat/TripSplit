import { Router } from 'express';
import type { ExpenseController } from '../controllers/expense.controller';

export function expenseRoutes(controller: ExpenseController): Router {
  const router = Router();
  router.post('/trips/:tripId/expenses', controller.create);
  router.patch('/trips/:tripId/expenses/:expenseId', controller.update);
  router.delete('/trips/:tripId/expenses/:expenseId', controller.remove);
  router.post('/trips/:tripId/expenses/:expenseId/restore', controller.restore);
  return router;
}
