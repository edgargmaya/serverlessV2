import { randomUUID } from 'node:crypto';
import { SignJWT } from 'jose';
import type { AppConfig } from '../shared/config.js';
import { loadPrivateKey } from '../shared/keys.js';
import { OAuthError } from '../shared/oauth-error.js';
import { authenticateClient } from './clients.js';
import { authenticateUser } from './users.js';

export type TokenRequest = {
  grant_type: string;
  client_id: string;
  client_secret: string;
  username?: string;
  password?: string;
};

export type TokenResponse = {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
};

let privateKeyPromise: ReturnType<typeof loadPrivateKey> | undefined;

function signingKey() {
  if (!privateKeyPromise) privateKeyPromise = loadPrivateKey();
  return privateKeyPromise;
}

export async function issueToken(input: TokenRequest, config: AppConfig): Promise<TokenResponse> {
  const client = authenticateClient(input.client_id, input.client_secret);
  if (!client) {
    throw new OAuthError('invalid_client', 'Unknown client or invalid client_secret', 401);
  }

  if (input.grant_type === 'password') {
    if (!input.username || !input.password) {
      throw new OAuthError('invalid_request', 'username and password are required');
    }
    const user = authenticateUser(input.username, input.password);
    if (!user) {
      throw new OAuthError('invalid_grant', 'Invalid username or password');
    }
    const access_token = await signAccessToken(config, {
      sub: user.id,
      preferred_username: user.username,
      plan: user.plan,
      client_id: client.id,
    });
    return { access_token, token_type: 'Bearer', expires_in: config.accessTokenTtlSec };
  }

  if (input.grant_type === 'client_credentials') {
    const access_token = await signAccessToken(config, {
      sub: client.id,
      client_id: client.id,
    });
    return { access_token, token_type: 'Bearer', expires_in: config.accessTokenTtlSec };
  }

  throw new OAuthError('unsupported_grant_type', 'Use password or client_credentials');
}

async function signAccessToken(
  config: AppConfig,
  claims: {
    sub: string;
    client_id: string;
    preferred_username?: string;
    plan?: string;
  },
): Promise<string> {
  const { key, jwk } = await signingKey();
  const jwt = new SignJWT({
    client_id: claims.client_id,
    token_use: 'access',
    ...(claims.preferred_username ? { preferred_username: claims.preferred_username } : {}),
    ...(claims.plan ? { plan: claims.plan } : {}),
  })
    .setProtectedHeader({ alg: 'RS256', kid: typeof jwk.kid === 'string' ? jwk.kid : 'auth-server-1' })
    .setIssuer(config.issuer)
    .setAudience(config.audience)
    .setSubject(claims.sub)
    .setIssuedAt()
    .setExpirationTime(`${config.accessTokenTtlSec}s`)
    .setJti(randomUUID());

  return jwt.sign(key);
}
