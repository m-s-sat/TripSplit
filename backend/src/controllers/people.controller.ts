import type { Request, Response } from 'express';
import { userSearchSchema } from '@tripsplit/shared';
import { validate } from '../core/validation';
import type { PeopleService } from '../services/people.service';
import { Controller } from './base.controller';

export class PeopleController extends Controller {
  constructor(private readonly people: PeopleService) {
    super();
  }

  search = async (req: Request, res: Response): Promise<void> => {
    const userId = this.userId(req);
    const input = validate(userSearchSchema, req.query);
    this.send(res, await this.people.search(userId, input.q, input.tripId));
  };
}
