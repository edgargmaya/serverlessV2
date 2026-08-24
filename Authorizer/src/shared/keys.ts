import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { importJWK, type JWK } from 'jose';

type ImportedKey = Awaited<ReturnType<typeof importJWK>>;

export function keysDir(): string {
  return join(process.cwd(), 'keys');
}

export function readJwk(name: 'private' | 'public'): JWK {
  const raw = readFileSync(join(keysDir(), `${name}.jwk.json`), 'utf8');
  return JSON.parse(raw) as JWK;
}

export async function loadPrivateKey(): Promise<{ key: ImportedKey; jwk: JWK }> {
  const jwk = readJwk('private');
  return { key: await importJWK(jwk, 'RS256'), jwk };
}

export async function loadPublicKey(): Promise<{ key: ImportedKey; jwk: JWK }> {
  const jwk = readJwk('public');
  return { key: await importJWK(jwk, 'RS256'), jwk };
}

export function publicJwks() {
  const jwk = readJwk('public');
  return { keys: [jwk] };
}
