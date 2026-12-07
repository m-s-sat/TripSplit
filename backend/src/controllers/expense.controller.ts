import type { Request, Response } from 'express';
import { createExpenseSchema, updateExpenseSchema } from '@tripsplit/shared';
import { validate } from '../core/validation';
import type { ExpenseService } from '../services/expense.service';
import type { TripChangePublisher } from '../services/publisher';
import { TripScopedController } from './base.controller';

export class ExpenseController extends TripScopedController {
  constructor(
    private readonly expenses: ExpenseService,
    publisher: TripChangePublisher,
  ) {
    super(publisher);
  }

  create = async (req: Request, res: Response): Promise<void> => {
    const userId = this.userId(req);
    const input = validate(createExpenseSchema, req.body);
    const outcome = await this.expenses.create(this.param(req, 'tripId'), userId, input);
    if (outcome.kind === 'replayed') {
      this.send(res, await this.publisher.current(outcome.tripId, outcome.memberId));
      return;
    }
    await this.sendChange(res, outcome.change, 201);
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const userId = this.userId(req);
    const input = validate(updateExpenseSchema, req.body);
    await this.sendChange(res, await this.expenses.update(this.param(req, 'tripId'), this.param(req, 'expenseId'), userId, input));
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    await this.sendChange(res, await this.expenses.remove(this.param(req, 'tripId'), this.param(req, 'expenseId'), this.userId(req)));
  };

  restore = async (req: Request, res: Response): Promise<void> => {
    await this.sendChange(res, await this.expenses.restore(this.param(req, 'tripId'), this.param(req, 'expenseId'), this.userId(req)));
  };
}
