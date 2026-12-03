const path = require('path');
const dotenv = require('dotenv');
const { z } = require('zod');

if (process.env.NODE_ENV !== 'production') {
  dotenv.config({ path: path.resolve(process.cwd(), '.env') });
}

const isTest = process.env.NODE_ENV === 'test';
const isProd = process.env.NODE_ENV === 'production';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  API_BASE_URL: z.string().default('http://localhost:5000'),
  MONGODB_URI: z
    .string()
    .default(isTest ? 'mongodb://127.0.0.1:27017/lifeos_test' : 'mongodb://127.0.0.1:27017/lifeos'),
  REDIS_URL: z.string().default('redis://127.0.0.1:6379'),
  REDIS_ENABLED: z
    .string()
    .default(isTest ? 'false' : 'true')
    .transform((v) => v !== 'false'),
  JWT_ACCESS_SECRET: z
    .string()
    .min(isProd ? 32 : 16)
    .default(isProd ? '' : 'lifeos-dev-access-secret-change-in-production-32'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(isProd ? 32 : 16)
    .default(isProd ? '' : 'lifeos-dev-refresh-secret-change-in-production-32'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().int().positive().default(7),
  COOKIE_DOMAIN: z.string().optional().default(''),
  COOKIE_SECURE: z
    .string()
    .default(isProd ? 'true' : 'false')
    .transform((v) => v === 'true'),
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: z
    .string()
    .default('false')
    .transform((v) => v === 'true'),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  EMAIL_FROM: z.string().default('LifeOS <no-reply@lifeos.app>'),
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
  CLOUDINARY_API_KEY: z.string().optional().default(''),
  CLOUDINARY_API_SECRET: z.string().optional().default(''),
  ENABLE_DEMO_ACCOUNT: z
    .string()
    .default(isProd ? 'false' : 'true')
    .transform((v) => v === 'true'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default(isTest ? 'silent' : 'info'),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const env = parsed.data;

if (isProd && (!process.env.JWT_ACCESS_SECRET || !process.env.JWT_REFRESH_SECRET || !process.env.MONGODB_URI)) {
  console.error('Production environment requires MONGODB_URI, JWT_ACCESS_SECRET, and JWT_REFRESH_SECRET.');
  process.exit(1);
}

module.exports = env;
