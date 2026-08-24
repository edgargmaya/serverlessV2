/**
 * Factory Fastify del Auth Server (token, JWKS, discovery).
 */

import formbody from '@fastify/formbody';
import Fastify, { type FastifyInstance } from 'fastify';
import { oauthRoutes } from './routes/oauth.js';

const isLambda = Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME);
const isTest = Boolean(process.env.VITEST);

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: !isLambda && !isTest,
    requestIdHeader: 'x-request-id',
  });

  await app.register(formbody);
  await app.register(oauthRoutes);
  return app;
}
