/**
 * Genera el par RS256 (JWK) si aún no existe.
 * El Authorizer solo empaqueta la clave pública; el Auth Server, ambas.
 */
import { mkdir, writeFile, access } from 'node:fs/promises';
import { constants } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exportJWK, generateKeyPair } from 'jose';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'keys');
const privatePath = join(dir, 'private.jwk.json');
const publicPath = join(dir, 'public.jwk.json');
const kid = 'auth-server-1';

async function exists(path) {
  try {
    await access(path, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

if ((await exists(privatePath)) && (await exists(publicPath))) {
  process.exit(0);
}

await mkdir(dir, { recursive: true });
const { publicKey, privateKey } = await generateKeyPair('RS256', { extractable: true });
const priv = await exportJWK(privateKey);
const pub = await exportJWK(publicKey);
Object.assign(priv, { alg: 'RS256', use: 'sig', kid });
Object.assign(pub, { alg: 'RS256', use: 'sig', kid });
await writeFile(privatePath, `${JSON.stringify(priv, null, 2)}\n`);
await writeFile(publicPath, `${JSON.stringify(pub, null, 2)}\n`);
console.log('Generated RS256 JWKS in keys/');
