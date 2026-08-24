/**
 * Entrypoint de AWS Lambda y arranque local.
 *
 * - En AWS: API Gateway HTTP API (payload 2.0) invoca `handler`.
 * - @fastify/aws-lambda traduce el evento API Gateway ↔ request/response Fastify.
 * - Lazy init: la app se crea en la primera invocación y se reutiliza en warms.
 */

import awsLambdaFastify from '@fastify/aws-lambda';
import type { Context } from 'aws-lambda';
import type { FastifyInstance } from 'fastify';
import { buildApp } from './app.js';

/**
 * Firma Promise del adaptador aws-lambda-fastify.
 * El paquete declara overloads Promise|Callback; tipamos explícitamente Promise.
 */
type LambdaProxy = (
  event: unknown,
  context: Context,
) => Promise<{
  statusCode: number;
  headers: Record<string, string>;
  body: string;
  isBase64Encoded?: boolean;
  cookies?: string[];
}>;

let appPromise: Promise<FastifyInstance> | undefined;
let proxy: LambdaProxy | undefined;

function getApp(): Promise<FastifyInstance> {
  if (!appPromise) appPromise = buildApp();
  return appPromise;
}

async function getProxy(): Promise<LambdaProxy> {
  if (proxy) return proxy;
  const app = await getApp();
  proxy = awsLambdaFastify(app, { decorateRequest: false }) as LambdaProxy;
  await app.ready();
  return proxy;
}

/** Servidor HTTP local (`pnpm dev`). Misma app que Lambda, sin API Gateway. */
export async function startLocal(port = Number(process.env.PORT ?? 3000)): Promise<void> {
  const app = await getApp();
  await app.listen({ port, host: '0.0.0.0' });
  console.log(`Listening on http://127.0.0.1:${port}`);
}

/**
 * Handler exportado al runtime Node de Lambda (`handler.handler` en SAM).
 * `callbackWaitsForEmptyEventLoop = false` evita que Lambda espere sockets keep-alive.
 */
export const handler = async (event: unknown, context: Context) => {
  context.callbackWaitsForEmptyEventLoop = false;
  const run = await getProxy();
  return run(event, context);
};
