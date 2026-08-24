import { afterAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';

describe('/saludo', () => {
  const appPromise = buildApp();

  afterAll(async () => {
    const app = await appPromise;
    await app.close();
  });

  describe('GET', () => {
    it('saluda con el query param usuario', async () => {
      const app = await appPromise;
      const res = await app.inject({
        method: 'GET',
        url: '/saludo?usuario=Edgar',
      });

      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual({ message: 'Hola, Edgar' });
      expect(res.headers['x-serverless-layer']).toBe('1');
    });

    it('responde 400 si falta usuario', async () => {
      const app = await appPromise;
      const res = await app.inject({
        method: 'GET',
        url: '/saludo',
      });

      expect(res.statusCode).toBe(400);
    });

    it('responde 400 si usuario está vacío', async () => {
      const app = await appPromise;
      const res = await app.inject({
        method: 'GET',
        url: '/saludo?usuario=',
      });

      expect(res.statusCode).toBe(400);
    });
  });

  describe('POST', () => {
    it('saluda con el body JSON', async () => {
      const app = await appPromise;
      const res = await app.inject({
        method: 'POST',
        url: '/saludo',
        headers: { 'content-type': 'application/json' },
        payload: { usuario: 'Edgar' },
      });

      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual({ message: 'Hola, Edgar' });
      expect(res.headers['x-serverless-layer']).toBe('1');
    });

    it('responde 400 si el body no trae usuario', async () => {
      const app = await appPromise;
      const res = await app.inject({
        method: 'POST',
        url: '/saludo',
        headers: { 'content-type': 'application/json' },
        payload: {},
      });

      expect(res.statusCode).toBe(400);
    });

    it('responde 400 si usuario está vacío', async () => {
      const app = await appPromise;
      const res = await app.inject({
        method: 'POST',
        url: '/saludo',
        headers: { 'content-type': 'application/json' },
        payload: { usuario: '' },
      });

      expect(res.statusCode).toBe(400);
    });
  });
});
