import type { Request, Response } from 'express';
import { sendInvitationSchema } from '@tripsplit/shared';
import { validate } from '../core/validation';
import type { InvitationService } from '../services/invitation.service';
import type { TripChangePublisher } from '../services/publisher';
import { TripScopedController } from './base.controller';

export class InvitationController extends TripScopedController {
  constructor(
    private readonly invitations: InvitationService,
    publisher: TripChangePublisher,
  ) {
    super(publisher);
  }

  create = async (req: Request, res: Response): Promise<void> => {
    const userId = this.userId(req);
    const input = validate(sendInvitationSchema, req.body);
    await this.sendChange(res, await this.invitations.send(this.param(req, 'tripId'), userId, input), 201);
  };

  cancel = async (req: Request, res: Response): Promise<void> => {
    const change = await this.invitations.cancel(this.param(req, 'tripId'), this.param(req, 'invitationId'), this.userId(req));
    await this.sendChange(res, change);
  };

  mine = async (req: Request, res: Response): Promise<void> => {
    this.send(res, await this.invitations.mine(this.userId(req)));
  };

  accept = async (req: Request, res: Response): Promise<void> => {
    const outcome = await this.invitations.accept(this.param(req, 'invitationId'), this.userId(req));
    if (outcome.change) this.publisher.notify(outcome.change);
    this.publisher.notifyAccounts([outcome.notice]);
    this.send(res, outcome.result, outcome.change ? 201 : 200);
  };

  decline = async (req: Request, res: Response): Promise<void> => {
    const outcome = await this.invitations.decline(this.param(req, 'invitationId'), this.userId(req));
    this.publisher.signal(outcome.signal);
    this.send(res, outcome.invitation);
  };
}
