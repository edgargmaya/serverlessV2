import { scryptSync, timingSafeEqual } from 'node:crypto';

export type UserPlan = 'free' | 'premium';

export type User = {
  id: string;
  username: string;
  plan: UserPlan;
};

type StoredUser = User & {
  salt: Buffer;
  hash: Buffer;
};

/** Credenciales de laboratorio (como AuthServer). Nunca así en producción. */
const LAB_USERS = [
  { id: 'user-alice', username: 'alice', password: 'alice123', plan: 'free' as const },
  { id: 'user-bob', username: 'bob', password: 'bob123', plan: 'premium' as const },
];

const PEPPER = 'serverless-auth-lab-pepper';

function saltFor(username: string): Buffer {
  return scryptSync(username, PEPPER, 16);
}

function hashPassword(password: string, salt: Buffer): Buffer {
  return scryptSync(password, salt, 32);
}

const stored: StoredUser[] = LAB_USERS.map((u) => {
  const salt = saltFor(u.username);
  return {
    id: u.id,
    username: u.username,
    plan: u.plan,
    salt,
    hash: hashPassword(u.password, salt),
  };
});

function dummyCompare(password: string): void {
  const salt = Buffer.alloc(16);
  hashPassword(password, salt);
}

export function authenticateUser(username: string, password: string): User | undefined {
  const user = stored.find((u) => u.username === username);
  if (!user) {
    dummyCompare(password);
    return undefined;
  }
  const candidate = hashPassword(password, user.salt);
  if (candidate.length !== user.hash.length || !timingSafeEqual(candidate, user.hash)) {
    return undefined;
  }
  return { id: user.id, username: user.username, plan: user.plan };
}
