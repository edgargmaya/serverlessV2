/**
 * Lambda Authorizer HTTP API (payload 2.0, simple responses).
 * API Gateway invoca esto en cada request a /saludo (con cache ReauthorizeEvery).
 */

import type { APIGatewayRequestAuthorizerEventV2 } from 'aws-lambda';
import { loadConfig } from '../shared/config.js';
import { extractBearer, verifyAccessToken } from './verify.js';

export type AuthorizerContext = {
  sub: string;
  username: string;
  plan: string;
};

const config = loadConfig();

function authorizationHeader(event: APIGatewayRequestAuthorizerEventV2): string | undefined {
  const headers = event.headers ?? {};
  const direct = headers.authorization ?? headers.Authorization;
  if (typeof direct === 'string') return direct;
  const source = event.identitySource?.[0];
  return typeof source === 'string' ? source : undefined;
}

type AuthorizerResult = {
  isAuthorized: boolean;
  context?: AuthorizerContext;
};

export const handler = async (event: APIGatewayRequestAuthorizerEventV2): Promise<AuthorizerResult> => {
  const token = extractBearer(authorizationHeader(event));
  if (!token) {
    return { isAuthorized: false };
  }

  try {
    const identity = await verifyAccessToken(token, config);
    return {
      isAuthorized: true,
      context: {
        sub: identity.sub,
        username: identity.username,
        plan: identity.plan,
      },
    };
  } catch {
    return { isAuthorized: false };
  }
};
