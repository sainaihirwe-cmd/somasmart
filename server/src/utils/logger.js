import { env } from '../config/env.js';
const fmt = (lvl, args) => [`[${new Date().toISOString()}] ${lvl}`, ...args];
export const logger = {
  info: (...a) => !env.isTest && console.log(...fmt('INFO', a)),
  warn: (...a) => !env.isTest && console.warn(...fmt('WARN', a)),
  error: (...a) => !env.isTest && console.error(...fmt('ERROR', a)),
};
