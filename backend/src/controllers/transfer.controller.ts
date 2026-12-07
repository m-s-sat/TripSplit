import type { Request, Response } from 'express';
import { createTransferSchema } from '@tripsplit/shared';
import { validate } from '../core/validation';
import type { TripChangePublisher } from '../services/publisher';
import type { TransferService } from '../services/transfer.service';
import { TripScopedController } from './base.controller';

export class TransferController extends TripScopedController {
  constructor(
    private readonly transfers: TransferService,
    publisher: TripChangePublisher,
  ) {
    super(publisher);
  }

  record = async (req: Request, res: Response): Promise<void> => {
    const userId = this.userId(req);
    const input = validate(createTransferSchema, req.body);
    await this.sendChange(res, await this.transfers.record(this.param(req, 'tripId'), userId, input), 201);
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    await this.sendChange(res, await this.transfers.remove(this.param(req, 'tripId'), this.param(req, 'transferId'), this.userId(req)));
  };
}
