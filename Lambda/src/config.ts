/**
 * Config inyectada al plugin desde env (SAM / pnpm dev).
 * Sin REDIS_HOST el rate-limit es in-memory (una instancia).
 */

import type { LayerOptions } from '@edgargmaya/fastify-layer';

function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number.parseInt(raw, 10);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`Invalid integer for ${name}: ${raw}`);
  }
  return value;
}

function envBool(name: string, fallback: boolean): boolean {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(raw.toLowerCase());
}

export function layerOptions(): LayerOptions {
  const host = process.env.REDIS_HOST?.trim();
  const password = process.env.REDIS_PASSWORD?.trim();

  return {
    include: ['/saludo'],
    jwt: {
      issuer: process.env.JWT_ISSUER ?? 'urn:serverless:auth',
      audience: process.env.JWT_AUDIENCE ?? 'urn:serverless:saludo-api',
    },
    keyParts: ['username', 'plan', 'ip'],
    rateLimit: {
      byProfile: {
        free: envInt('RATE_LIMIT_FREE_MAX', 10),
        premium: envInt('RATE_LIMIT_PREMIUM_MAX', 25),
      },
      timeWindowMs: envInt('RATE_LIMIT_WINDOW_MS', 60_000),
      skipOnError: envBool('RATE_LIMIT_SKIP_ON_ERROR', false),
      banThreshold: envInt('RATE_LIMIT_BAN_THRESHOLD', 5),
      nameSpace: process.env.RATE_LIMIT_NAMESPACE ?? 'saludo-rl:',
    },
    ...(host
      ? {
          redis: {
            host,
            port: envInt('REDIS_PORT', 6379),
            tls: envBool('REDIS_TLS', false),
            ...(password ? { password } : {}),
          },
        }
      : {}),
  };
}
