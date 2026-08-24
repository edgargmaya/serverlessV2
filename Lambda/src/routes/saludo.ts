import type { FastifyInstance } from 'fastify';
import { saludoGetSchema, saludoPostSchema, type UsuarioInput } from '../schemas/saludo.js';
import { buildGreeting } from '../services/greeting.js';

/**
 * Registra la ruta /saludo con los métodos GET y POST en la instancia de Fastify.
 * Ambas rutas usan el mismo schema de validación y el mismo servicio para construir el mensaje.
 */
export async function addSaludoEndpoints(app: FastifyInstance): Promise<void> {
  app.get<{ Querystring: UsuarioInput }>(
    '/saludo',
    { schema: saludoGetSchema },
    async (request) => buildGreeting(request.query.usuario),
  );

  app.post<{ Body: UsuarioInput }>(
    '/saludo',
    { schema: saludoPostSchema },
    async (request) => buildGreeting(request.body.usuario),
  );
}
