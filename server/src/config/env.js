import dotenv from 'dotenv';
dotenv.config();

const bool = (v, d = false) => (v === undefined ? d : ['1', 'true', 'yes'].includes(String(v).toLowerCase()));
// Render sets RENDER=true on every service, so treat it as production even if NODE_ENV was not added.
const isProd = process.env.NODE_ENV === 'production' || process.env.RENDER === 'true';

// Fail fast with a clear message when a production deploy is missing required settings.
if (isProd) {
  const missing = ['MONGODB_URI', 'JWT_SECRET', 'CLIENT_URL'].filter((k) => !process.env[k]);
  if (missing.length) {
    console.error(`Missing required environment variable(s): ${missing.join(', ')}. Add them in the Render service -> Environment tab.`);
    process.exit(1);
  }
}

export const env = {
  isProd,
  isTest: process.env.NODE_ENV === 'test',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/somasmart',
  jwtSecret: process.env.JWT_SECRET || (isProd ? '' : 'dev-only-insecure-secret-change-me'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieName: process.env.COOKIE_NAME || 'somasmart_token',
  // Cross-site cookies (Vercel frontend + Render backend) need SameSite=None; Secure.
  cookieSameSite: process.env.COOKIE_SAMESITE || (isProd ? 'none' : 'lax'),
  cookieSecure: bool(process.env.COOKIE_SECURE, isProd),
  clientUrls: (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((s) => s.trim()).filter(Boolean),
  trustProxy: bool(process.env.TRUST_PROXY, isProd),
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB) || 15,
  uploadDir: process.env.UPLOAD_DIR || 'uploads',
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  },
  smtp: {
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: bool(process.env.SMTP_SECURE, false),
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.EMAIL_FROM || 'SomaSmart <no-reply@somasmart.local>',
  },
  requireEmailVerification: bool(process.env.REQUIRE_EMAIL_VERIFICATION, false),
  ai: {
    provider: process.env.AI_PROVIDER || 'anthropic', // 'anthropic' | 'openai' (any OpenAI-compatible API)
    apiKey: process.env.AI_API_KEY || process.env.ANTHROPIC_API_KEY,
    baseUrl: process.env.AI_BASE_URL,
    model: process.env.AI_MODEL || 'claude-haiku-5-5',
    dailyLimit: Number(process.env.AI_DAILY_LIMIT) || 30,
  },
  enableJobs: bool(process.env.ENABLE_JOBS, true),
};

export function assertEnv() {
  if (!env.jwtSecret || env.jwtSecret.length < (env.isProd ? 32 : 16)) {
    throw new Error('JWT_SECRET must be set (min 32 chars in production). Generate one: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"');
  }
}
