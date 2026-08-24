/**
 * Factory de la aplicación Fastify.
 * Inyectable en tests (`app.inject`) y reutilizada por el handler Lambda y `pnpm dev`.
 */

import Fastify, { type FastifyInstance } from 'fastify';
import fastifyLayer from '@edgargmaya/fastify-layer';
import { layerOptions } from './config.js';
import { addSaludoEndpoints } from './routes/saludo.js';

const isLambda = Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME);
const isTest = Boolean(process.env.VITEST);

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: !isLambda && !isTest,
    requestIdHeader: 'x-request-id',
  });

  await app.register(fastifyLayer, layerOptions());

  await addSaludoEndpoints(app);
  return app;
}
