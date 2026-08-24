/**
 * JSON Schema de Fastify para /saludo.
 * La validación ocurre antes del handler: query (GET) o body (POST).
 */

const usuarioSchema = {
  type: 'object',
  required: ['usuario'],
  additionalProperties: false,
  properties: {
    usuario: { type: 'string', minLength: 1 },
  },
} as const;

const greetingResponseSchema = {
  type: 'object',
  properties: {
    message: { type: 'string' },
  },
} as const;

export const saludoGetSchema = {
  querystring: usuarioSchema,
  response: {
    200: greetingResponseSchema,
  },
};

export const saludoPostSchema = {
  body: usuarioSchema,
  response: {
    200: greetingResponseSchema,
  },
};

export type UsuarioInput = {
  usuario: string;
};
