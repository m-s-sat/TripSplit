import type { Request, Response } from 'express';
import { createTripSchema, updateTripSchema } from '@tripsplit/shared';
import { validate } from '../core/validation';
import type { TripChangePublisher } from '../services/publisher';
import type { TripRemoval, TripService } from '../services/trip.service';
import { TripScopedController } from './base.controller';

export class TripController extends TripScopedController {
  constructor(
    private readonly trips: TripService,
    publisher: TripChangePublisher,
  ) {
    super(publisher);
  }

  list = async (req: Request, res: Response): Promise<void> => {
    this.send(res, await this.trips.listForUser(this.userId(req)));
  };

  history = async (req: Request, res: Response): Promise<void> => {
    this.send(res, await this.trips.history(this.userId(req)));
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    await this.finish(res, await this.trips.remove(this.param(req, 'tripId'), this.userId(req)));
  };

  exit = async (req: Request, res: Response): Promise<void> => {
    await this.finish(res, await this.trips.exit(this.param(req, 'tripId'), this.userId(req)));
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const userId = this.userId(req);
    const input = validate(createTripSchema, req.body);
    await this.sendChange(res, await this.trips.create(userId, input), 201);
  };

  get = async (req: Request, res: Response): Promise<void> => {
    this.send(res, await this.trips.snapshotFor(this.param(req, 'tripId'), this.userId(req)));
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const userId = this.userId(req);
    const input = validate(updateTripSchema, req.body);
    await this.sendChange(res, await this.trips.update(this.param(req, 'tripId'), userId, input));
  };

  close = async (req: Request, res: Response): Promise<void> => {
    await this.sendChange(res, await this.trips.close(this.param(req, 'tripId'), this.userId(req)));
  };

  reopen = async (req: Request, res: Response): Promise<void> => {
    await this.sendChange(res, await this.trips.reopen(this.param(req, 'tripId'), this.userId(req)));
  };

  report = async (req: Request, res: Response): Promise<void> => {
    this.send(res, await this.trips.reportFor(this.param(req, 'tripId'), this.userId(req)));
  };

  private async finish(res: Response, removal: TripRemoval): Promise<void> {
    if (removal.change) this.publisher.notify(removal.change);
    this.publisher.notifyAccounts(removal.notices);
    if (removal.exitedUserId) await this.publisher.leaveTrip(removal.exitedUserId, removal.result.tripId);
    this.send(res, removal.result);
  }
}
