import { afterAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/auth-server/app.js';

describe('Auth Server HTTP', () => {
  const appPromise = buildApp();

  afterAll(async () => {
    const app = await appPromise;
    await app.close();
  });

  it('publica JWKS con una clave RS256', async () => {
    const app = await appPromise;
    const res = await app.inject({ method: 'GET', url: '/jwks' });
    expect(res.statusCode).toBe(200);
    const body = res.json() as { keys: Array<{ kty: string; alg: string }> };
    expect(body.keys).toHaveLength(1);
    expect(body.keys[0]?.kty).toBe('RSA');
    expect(body.keys[0]?.alg).toBe('RS256');
  });

  it('publica discovery OAuth', async () => {
    const app = await appPromise;
    const res = await app.inject({
      method: 'GET',
      url: '/.well-known/oauth-authorization-server',
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as { grant_types_supported: string[] };
    expect(body.grant_types_supported).toContain('password');
  });

  it('POST /oauth/token (JSON) devuelve Bearer para alice', async () => {
    const app = await appPromise;
    const res = await app.inject({
      method: 'POST',
      url: '/oauth/token',
      headers: { 'content-type': 'application/json' },
      payload: {
        grant_type: 'password',
        client_id: 'saludo-cli',
        client_secret: 'saludo-cli-secret',
        username: 'alice',
        password: 'alice123',
      },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as { access_token: string; token_type: string };
    expect(body.token_type).toBe('Bearer');
    expect(body.access_token).toMatch(/^eyJ/);
  });

  it('POST /oauth/token (form) funciona igual', async () => {
    const app = await appPromise;
    const res = await app.inject({
      method: 'POST',
      url: '/oauth/token',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      payload:
        'grant_type=password&client_id=saludo-cli&client_secret=saludo-cli-secret&username=bob&password=bob123',
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ token_type: 'Bearer' });
  });

  it('responde 401 invalid_client', async () => {
    const app = await appPromise;
    const res = await app.inject({
      method: 'POST',
      url: '/oauth/token',
      headers: { 'content-type': 'application/json' },
      payload: {
        grant_type: 'client_credentials',
        client_id: 'saludo-cli',
        client_secret: 'bad',
      },
    });
    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ error: 'invalid_client' });
  });

  it('responde 400 si falta el body OAuth', async () => {
    const app = await appPromise;
    const res = await app.inject({
      method: 'POST',
      url: '/oauth/token',
      headers: { 'content-type': 'application/json' },
      payload: {},
    });
    expect(res.statusCode).toBe(400);
  });
});
