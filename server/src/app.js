import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import morgan from 'morgan';
import { env } from './config/env.js';
import routes from './routes/index.js';
import { errorHandler, notFound } from './middleware/error.js';
import { maintenanceGuard } from './middleware/maintenance.js';
import { sanitize, apiLimiter, originGuard, noStore } from './middleware/security.js';

export function createApp() {
  const app = express();
  if (env.trustProxy) app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({
    origin(origin, cb) {
      // Allow same-origin / tools without Origin header, and the explicitly configured frontends only.
      cb(null, !origin || env.clientUrls.includes(origin)); // disallowed origins simply get no CORS headers
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  }));
  app.use(compression());
  if (!env.isTest) app.use(morgan(env.isProd ? 'combined' : 'dev'));
  app.use(express.json({ limit: '200kb' }));
  app.use(express.urlencoded({ extended: false, limit: '200kb' }));
  app.use(cookieParser());
  app.use(sanitize);
  app.use('/api', noStore, apiLimiter, originGuard);

  app.use('/api', maintenanceGuard);
  app.use('/api', routes);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
