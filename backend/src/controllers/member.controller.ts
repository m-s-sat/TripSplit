import type { Request, Response } from 'express';
import { addMemberSchema, rejoinMemberSchema, updateMemberSchema } from '@tripsplit/shared';
import { validate } from '../core/validation';
import type { MemberService } from '../services/member.service';
import type { TripChangePublisher } from '../services/publisher';
import { TripScopedController } from './base.controller';

export class MemberController extends TripScopedController {
  constructor(
    private readonly members: MemberService,
    publisher: TripChangePublisher,
  ) {
    super(publisher);
  }

  add = async (req: Request, res: Response): Promise<void> => {
    const userId = this.userId(req);
    const input = validate(addMemberSchema, req.body);
    await this.sendChange(res, await this.members.add(this.param(req, 'tripId'), userId, input), 201);
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const userId = this.userId(req);
    const input = validate(updateMemberSchema, req.body);
    await this.sendChange(res, await this.members.update(this.param(req, 'tripId'), this.param(req, 'memberId'), userId, input));
  };

  rejoin = async (req: Request, res: Response): Promise<void> => {
    const userId = this.userId(req);
    const input = validate(rejoinMemberSchema, req.body);
    await this.sendChange(res, await this.members.rejoin(this.param(req, 'tripId'), this.param(req, 'memberId'), userId, input.activeFrom));
  };
}
