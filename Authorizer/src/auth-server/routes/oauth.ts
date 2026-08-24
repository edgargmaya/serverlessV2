import type { FastifyInstance, FastifyRequest } from 'fastify';
import { loadConfig } from '../../shared/config.js';
import { publicJwks } from '../../shared/keys.js';
import { OAuthError } from '../../shared/oauth-error.js';
import { issueToken } from '../../services/tokens.js';
import { tokenBodySchema, type TokenBody } from '../schemas/token.js';

function requestBaseUrl(request: FastifyRequest, fallback: string): string {
  const hostHeader = request.headers['x-forwarded-host'] ?? request.headers.host;
  const host = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;
  if (!host) return fallback;
  const protoHeader = request.headers['x-forwarded-proto'];
  const protoRaw = Array.isArray(protoHeader) ? protoHeader[0] : protoHeader;
  const proto = protoRaw?.split(',')[0]?.trim() || 'http';
  return `${proto}://${host}`;
}

export async function oauthRoutes(app: FastifyInstance): Promise<void> {
  const config = loadConfig();

  app.get('/jwks', async () => publicJwks());

  app.get('/.well-known/oauth-authorization-server', async (request) => {
    const base = requestBaseUrl(request, config.publicBaseUrl);
    return {
      issuer: config.issuer,
      token_endpoint: `${base}/oauth/token`,
      jwks_uri: `${base}/jwks`,
      grant_types_supported: ['password', 'client_credentials'],
      token_endpoint_auth_methods_supported: ['client_secret_post'],
      response_types_supported: ['token'],
    };
  });

  app.post<{ Body: TokenBody }>(
    '/oauth/token',
    { schema: { body: tokenBodySchema } },
    async (request, reply) => {
      try {
        return await issueToken(request.body, config);
      } catch (err) {
        if (err instanceof OAuthError) {
          return reply.code(err.statusCode).send({
            error: err.error,
            error_description: err.message,
          });
        }
        throw err;
      }
    },
  );
}
