import type { Request, Response } from 'express';
import { guestAuthSchema, updateMeSchema } from '@tripsplit/shared';
import { validate } from '../core/validation';
import type { AuthService } from '../services/auth.service';
import { Controller } from './base.controller';

export class AuthController extends Controller {
  constructor(private readonly auth: AuthService) {
    super();
  }

  guest = async (req: Request, res: Response): Promise<void> => {
    const input = validate(guestAuthSchema, req.body);
    this.send(res, await this.auth.createGuest(input.name), 201);
  };

  me = async (req: Request, res: Response): Promise<void> => {
    this.send(res, await this.auth.me(this.userId(req)));
  };

  updateMe = async (req: Request, res: Response): Promise<void> => {
    const userId = this.userId(req);
    const input = validate(updateMeSchema, req.body);
    this.send(res, await this.auth.updateProfile(userId, input));
  };
}
