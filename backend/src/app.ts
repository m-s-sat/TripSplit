import compression from 'compression';
import cors from 'cors';
import express, { type Express, type Request } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import type { Container } from './container';
import { authenticate } from './core/auth';
import { errorHandler, notFoundHandler, rateLimitedBody } from './core/error-handler';
import { noIndex } from './core/robots';
import { apiRoutes } from './routes';

const LOOKUP_PATHS = new Set(['/api/auth/username', '/api/users/search']);

function isLookup(req: Request): boolean {
  return LOOKUP_PATHS.has(`${req.baseUrl}${req.path}`.replace(/\/+$/, ''));
}

function limiter(enabled: boolean, limit: number, windowMinutes: number, skip?: (req: Request) => boolean) {
  return rateLimit({
    windowMs: windowMinutes * 60_000,
    limit: enabled ? limit : Number.MAX_SAFE_INTEGER,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip,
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
  app.use(noIndex);
  app.use(cors({ origin: config.corsOrigins ?? true, credentials: true, maxAge: 600 }));
  app.use(compression());
  app.use(express.json({ limit: '200kb' }));
  app.use(authenticate(container.gate));

  const lookups = limiter(config.rateLimit, 120, 1);
  app.get('/', controllers.system.root);
  app.use('/api/auth/username', lookups);
  app.use('/api/users/search', lookups);
  app.use('/api/auth', limiter(config.rateLimit, 40, 10, isLookup));
  app.use('/api/demo', limiter(config.rateLimit, 20, 10));
  app.use('/api', limiter(config.rateLimit, 600, 1));
  app.use('/api', apiRoutes(controllers));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
