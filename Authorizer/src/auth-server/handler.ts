/**
 * Lambda del Auth Server: POST /oauth/token, GET /jwks, discovery.
 */

import awsLambdaFastify from '@fastify/aws-lambda';
import type { Context } from 'aws-lambda';
import type { FastifyInstance } from 'fastify';
import { buildApp } from './app.js';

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

export async function startLocal(port = Number(process.env.PORT ?? 4000)): Promise<void> {
  const app = await getApp();
  await app.listen({ port, host: '0.0.0.0' });
  console.log(`Auth Server listening on http://127.0.0.1:${port}`);
}

export const handler = async (event: unknown, context: Context) => {
  context.callbackWaitsForEmptyEventLoop = false;
  const run = await getProxy();
  return run(event, context);
};
