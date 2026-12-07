import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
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

  app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: {
      directives: {
        'default-src': ["'self'"],
        'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
        'img-src': ["'self'", 'data:', 'blob:', 'https:'],
        'media-src': ["'self'", 'blob:', 'https:'],
        'frame-src': ["'self'", 'https:'],
        'connect-src': ["'self'"],
      },
    },
  }));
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

  // One-service deploy: when the frontend has been built, serve it from this API (single URL, no CORS / cross-site cookies).
  const here = path.dirname(fileURLToPath(import.meta.url));
  const dist = ['../../frontend/dist', '../../client/dist'].map((p) => path.resolve(here, p)).find((p) => fs.existsSync(path.join(p, 'index.html')));
  if (dist && !env.isTest) {
    app.use(express.static(dist, { index: false, maxAge: '1h' }));
    app.get(/^\/(?!api(\/|$)).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
