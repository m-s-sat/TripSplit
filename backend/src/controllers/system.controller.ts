import type { Request, Response } from 'express';
import { Controller } from './base.controller';

export class SystemController extends Controller {
  root = (_req: Request, res: Response): void => {
    this.send(res, { name: 'TripSplit API', status: 'ok' });
  };

  health = (_req: Request, res: Response): void => {
    this.send(res, { ok: true, time: new Date().toISOString() });
  };
}
