import type { APIGatewayRequestAuthorizerEventV2 } from 'aws-lambda';
import { describe, expect, it } from 'vitest';
import { handler } from '../src/authorizer/handler.js';
import { loadConfig } from '../src/shared/config.js';
import { issueToken } from '../src/services/tokens.js';

function eventWithAuth(authorization?: string): APIGatewayRequestAuthorizerEventV2 {
  return {
    version: '2.0',
    type: 'REQUEST',
    routeArn: 'arn:aws:execute-api:us-east-1:123:api/GET/saludo',
    identitySource: authorization ? [authorization] : [],
    routeKey: 'GET /saludo',
    rawPath: '/saludo',
    rawQueryString: 'usuario=Edgar',
    headers: authorization ? { authorization } : {},
    requestContext: {
      accountId: '123',
      apiId: 'api',
      domainName: 'localhost',
      domainPrefix: 'localhost',
      http: {
        method: 'GET',
        path: '/saludo',
        protocol: 'HTTP/1.1',
        sourceIp: '127.0.0.1',
        userAgent: 'vitest',
      },
      requestId: 'id',
      routeKey: 'GET /saludo',
      stage: '$default',
      time: '17/Aug/2026:00:00:00 +0000',
      timeEpoch: 0,
    },
  };
}

describe('Lambda Authorizer', () => {
  it('autoriza un Bearer válido y rellena context', async () => {
    const issued = await issueToken(
      {
        grant_type: 'password',
        client_id: 'saludo-cli',
        client_secret: 'saludo-cli-secret',
        username: 'bob',
        password: 'bob123',
      },
      loadConfig(),
    );

    const result = await handler(eventWithAuth(`Bearer ${issued.access_token}`));
    expect(result.isAuthorized).toBe(true);
    expect(result.context).toMatchObject({
      sub: 'user-bob',
      username: 'bob',
      plan: 'premium',
    });
  });

  it('deniega sin Authorization', async () => {
    const result = await handler(eventWithAuth());
    expect(result.isAuthorized).toBe(false);
  });

  it('deniega un token basura', async () => {
    const result = await handler(eventWithAuth('Bearer not-a-jwt'));
    expect(result.isAuthorized).toBe(false);
  });
});
