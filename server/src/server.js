import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { env, assertEnv } from './config/env.js';
import { logger } from './utils/logger.js';
import { startJobs } from './services/jobs.js';
import { finalizeAttempt } from './services/grading.js';
import mongoose from 'mongoose';

async function main() {
  assertEnv();
  await connectDB();
  logger.info('MongoDB connected');
  const app = createApp();
  const server = app.listen(env.port, () => logger.info(`SomaSmart API listening on :${env.port} (${env.isProd ? 'production' : 'development'})`));
  if (env.enableJobs) startJobs(finalizeAttempt);

  const shutdown = async (sig) => {
    logger.info(`${sig} received, shutting down`);
    server.close(async () => { await mongoose.disconnect(); process.exit(0); });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

process.on('unhandledRejection', (e) => logger.error('Unhandled rejection', e));
main().catch((e) => { logger.error('Failed to start:', e.message); process.exit(1); });
