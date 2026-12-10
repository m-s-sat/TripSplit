import type { Request, Response } from 'express';
import { markNotificationsReadSchema, notificationPageSchema } from '@tripsplit/shared';
import { validate } from '../core/validation';
import type { NotificationService } from '../services/notification.service';
import { Controller } from './base.controller';

export class NotificationController extends Controller {
  constructor(private readonly notifications: NotificationService) {
    super();
  }

  list = async (req: Request, res: Response): Promise<void> => {
    const userId = this.userId(req);
    const input = validate(notificationPageSchema, req.query);
    this.send(res, await this.notifications.page(userId, input.cursor));
  };

  unread = async (req: Request, res: Response): Promise<void> => {
    this.send(res, await this.notifications.unread(this.userId(req)));
  };

  read = async (req: Request, res: Response): Promise<void> => {
    const userId = this.userId(req);
    const input = validate(markNotificationsReadSchema, req.body);
    this.send(res, await this.notifications.markRead(userId, input.ids));
  };

  readAll = async (req: Request, res: Response): Promise<void> => {
    this.send(res, await this.notifications.markAllRead(this.userId(req)));
  };
}
