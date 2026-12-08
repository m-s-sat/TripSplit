import compression from 'compression';
import cors from 'cors';
import express, { type Express } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import type { Container } from './container';
import { authenticate } from './core/auth';
import { errorHandler, notFoundHandler, rateLimitedBody } from './core/error-handler';
import { apiRoutes } from './routes';

function limiter(enabled: boolean, limit: number, windowMinutes: number) {
  return rateLimit({
    windowMs: windowMinutes * 60_000,
    limit: enabled ? limit : Number.MAX_SAFE_INTEGER,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json(rateLimitedBody());
    },
  });
}

export function createApp(container: Container): Express {
  const { config, controllers } = container;
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigins ?? true, maxAge: 600 }));
  app.use(compression());
  app.use(express.json({ limit: '200kb' }));
  app.use(authenticate(container.tokens));

  app.get('/', controllers.system.root);
  app.use('/api/auth', limiter(config.rateLimit, 40, 10));
  app.use('/api/demo', limiter(config.rateLimit, 20, 10));
  app.use('/api', limiter(config.rateLimit, 600, 1));
  app.use('/api', apiRoutes(controllers));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
