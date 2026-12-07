import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  SESSION_COOKIE_NAME: z.string().min(1).default('iuccarp_session'),
  DB_HOST: z.string().default('127.0.0.1'),
  DB_PORT: z.coerce.number().int().positive().default(3306),
  DB_USER: z.string().default('root'),
  DB_PASSWORD: z.string().default(''),
  DB_NAME: z.string().default('iuccarp'),
  DATABASE_URL: z.string().optional(),
  DB_SSL: z.enum(['true', 'false', '1', '0', '']).optional().default(''),
  DB_SSL_REJECT_UNAUTHORIZED: z.enum(['true', 'false', '1', '0', '']).optional().default('true'),
  DB_SSL_CA: z.string().optional(),
  DATA_ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, 'DATA_ENCRYPTION_KEY must be a 64-character hex string (32 bytes)')
    .default('0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'),
  UPLOAD_DIR: z.string().default('./uploads'),
});

export type AppEnv = z.infer<typeof envSchema>;

export function loadEnv(source: Record<string, string | undefined> = process.env): AppEnv {
  const effectiveSource =
    source.VERCEL === '1'
      ? {
          ...source,
          NODE_ENV: source.NODE_ENV ?? 'production',
          UPLOAD_DIR: source.UPLOAD_DIR ?? '/tmp/iuccarp-uploads',
        }
      : source;
  return envSchema.parse(effectiveSource);
}
