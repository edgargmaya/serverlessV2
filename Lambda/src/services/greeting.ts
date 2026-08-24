/**
 * Lógica de saludo: pura, sin I/O ni Fastify.
 * Las rutas solo extraen `usuario` y delegan aquí.
 */

export type Greeting = {
  message: string;
};

export function buildGreeting(usuario: string): Greeting {
  return { message: `Hola, ${usuario}` };
}
