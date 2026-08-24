import { jwtVerify, type JWTPayload } from 'jose';
import type { AppConfig } from '../shared/config.js';
import { loadPublicKey } from '../shared/keys.js';

export type AccessIdentity = {
  sub: string;
  username: string;
  plan: string;
};

let publicKeyPromise: ReturnType<typeof loadPublicKey> | undefined;

function verifyingKey() {
  if (!publicKeyPromise) publicKeyPromise = loadPublicKey();
  return publicKeyPromise;
}

export function extractBearer(authorization: string | undefined): string | undefined {
  if (!authorization) return undefined;
  if (!authorization.toLowerCase().startsWith('bearer ')) return undefined;
  const token = authorization.slice(7).trim();
  return token.length > 0 ? token : undefined;
}

export async function verifyAccessToken(token: string, config: AppConfig): Promise<AccessIdentity> {
  const { key } = await verifyingKey();
  const { payload } = await jwtVerify(token, key, {
    issuer: config.issuer,
    audience: config.audience,
    algorithms: ['RS256'],
  });
  return identityFromPayload(payload);
}

function identityFromPayload(payload: JWTPayload): AccessIdentity {
  const sub = typeof payload.sub === 'string' ? payload.sub : '';
  const username =
    typeof payload.preferred_username === 'string' ? payload.preferred_username : sub;
  const plan = typeof payload.plan === 'string' ? payload.plan : 'none';
  return { sub, username, plan };
}
