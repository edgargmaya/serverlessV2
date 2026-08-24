import { scryptSync, timingSafeEqual } from 'node:crypto';

export type Client = {
  id: string;
};

type StoredClient = Client & {
  salt: Buffer;
  hash: Buffer;
};

/** Cliente confidencial de laboratorio. */
const LAB_CLIENTS = [{ id: 'saludo-cli', secret: 'saludo-cli-secret' }];

const PEPPER = 'serverless-auth-lab-client-pepper';

function saltFor(id: string): Buffer {
  return scryptSync(id, PEPPER, 16);
}

function hashSecret(secret: string, salt: Buffer): Buffer {
  return scryptSync(secret, salt, 32);
}

const stored: StoredClient[] = LAB_CLIENTS.map((c) => {
  const salt = saltFor(c.id);
  return { id: c.id, salt, hash: hashSecret(c.secret, salt) };
});

function dummyCompare(secret: string): void {
  hashSecret(secret, Buffer.alloc(16));
}

export function authenticateClient(clientId: string, clientSecret: string): Client | undefined {
  const client = stored.find((c) => c.id === clientId);
  if (!client) {
    dummyCompare(clientSecret);
    return undefined;
  }
  const candidate = hashSecret(clientSecret, client.salt);
  if (candidate.length !== client.hash.length || !timingSafeEqual(candidate, client.hash)) {
    return undefined;
  }
  return { id: client.id };
}
