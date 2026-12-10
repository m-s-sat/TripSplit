import type { Request, Response } from 'express';
import { emailInviteSchema, joinTripSchema } from '@tripsplit/shared';
import { validate } from '../core/validation';
import type { InviteService } from '../services/invite.service';
import type { TripChangePublisher } from '../services/publisher';
import { TripScopedController } from './base.controller';

export class InviteController extends TripScopedController {
  constructor(
    private readonly invites: InviteService,
    publisher: TripChangePublisher,
  ) {
    super(publisher);
  }

  preview = async (req: Request, res: Response): Promise<void> => {
    this.send(res, await this.invites.preview(this.param(req, 'code'), req.userId ?? null));
  };

  emailInvite = async (req: Request, res: Response): Promise<void> => {
    const userId = this.userId(req);
    const input = validate(emailInviteSchema, req.body);
    this.send(res, await this.invites.inviteByEmail(this.param(req, 'tripId'), userId, input.email));
  };

  join = async (req: Request, res: Response): Promise<void> => {
    const userId = this.userId(req);
    const input = validate(joinTripSchema, req.body);
    const outcome = await this.invites.join(this.param(req, 'code'), userId, input);
    if (outcome.change) this.publisher.notify(outcome.change);
    this.send(res, outcome.result, outcome.change ? 201 : 200);
  };
}
