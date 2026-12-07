import type { Request, Response } from 'express';
import { requireUser } from '../core/auth';
import { BadRequestError } from '../core/errors';
import type { TripChangePublisher } from '../services/publisher';
import type { TripChange } from '../services/types';

export abstract class Controller {
  protected userId(req: Request): string {
    return requireUser(req);
  }

  protected param(req: Request, name: string): string {
    const value: unknown = req.params[name];
    if (typeof value !== 'string' || value.length === 0 || value.length > 64) throw new BadRequestError(`Invalid ${name}`);
    return value;
  }

  protected send<T>(res: Response, body: T, status = 200): void {
    res.status(status).json(body);
  }
}

export abstract class TripScopedController extends Controller {
  constructor(protected readonly publisher: TripChangePublisher) {
    super();
  }

  protected async sendChange(res: Response, change: TripChange, status = 200): Promise<void> {
    this.send(res, await this.publisher.publish(change), status);
  }
}
