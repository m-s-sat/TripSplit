import type { Request, Response } from 'express';
import { createStopSchema, moveStopSchema, reorderStopsSchema, updateStopSchema, upsertLegSchema } from '@tripsplit/shared';
import { validate } from '../core/validation';
import type { TripChangePublisher } from '../services/publisher';
import type { RouteService } from '../services/route.service';
import { TripScopedController } from './base.controller';

export class RouteController extends TripScopedController {
  constructor(
    private readonly route: RouteService,
    publisher: TripChangePublisher,
  ) {
    super(publisher);
  }

  addStop = async (req: Request, res: Response): Promise<void> => {
    const userId = this.userId(req);
    const input = validate(createStopSchema, req.body);
    await this.sendChange(res, await this.route.addStop(this.param(req, 'tripId'), userId, input), 201);
  };

  updateStop = async (req: Request, res: Response): Promise<void> => {
    const userId = this.userId(req);
    const input = validate(updateStopSchema, req.body);
    await this.sendChange(res, await this.route.updateStop(this.param(req, 'tripId'), this.param(req, 'stopId'), userId, input));
  };

  moveStop = async (req: Request, res: Response): Promise<void> => {
    const userId = this.userId(req);
    const input = validate(moveStopSchema, req.body);
    await this.sendChange(res, await this.route.moveStop(this.param(req, 'tripId'), this.param(req, 'stopId'), userId, input));
  };

  removeStop = async (req: Request, res: Response): Promise<void> => {
    await this.sendChange(res, await this.route.removeStop(this.param(req, 'tripId'), this.param(req, 'stopId'), this.userId(req)));
  };

  reorder = async (req: Request, res: Response): Promise<void> => {
    const userId = this.userId(req);
    const input = validate(reorderStopsSchema, req.body);
    await this.sendChange(res, await this.route.reorder(this.param(req, 'tripId'), userId, input.order));
  };

  setLeg = async (req: Request, res: Response): Promise<void> => {
    const userId = this.userId(req);
    const input = validate(upsertLegSchema, req.body);
    await this.sendChange(res, await this.route.setLeg(this.param(req, 'tripId'), userId, input));
  };
}
