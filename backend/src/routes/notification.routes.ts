import { Router } from 'express';
import type { NotificationController } from '../controllers/notification.controller';

export function notificationRoutes(controller: NotificationController): Router {
  const router = Router();
  router.get('/notifications', controller.list);
  router.get('/notifications/unread', controller.unread);
  router.post('/notifications/read', controller.read);
  router.post('/notifications/read-all', controller.readAll);
  return router;
}
