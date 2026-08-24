# Lambda `/saludo`

Función Node.js 22 + Fastify (TypeScript, pnpm). Expone dos rutas con el mismo resultado y distinta forma de recibir `usuario`.

| Método | Ruta | Entrada | Respuesta 200 |
|--------|------|---------|----------------|
| `GET` | `/saludo` | query `?usuario=Edgar` | `{ "message": "Hola, Edgar" }` |
| `POST` | `/saludo` | body `{ "usuario": "Edgar" }` | `{ "message": "Hola, Edgar" }` |

Sin `usuario` (o vacío) Fastify responde **400** por JSON Schema.

Detrás de API Gateway (`sam local` / `sam deploy`), `/saludo` exige `Authorization: Bearer <jwt>` (Lambda Authorizer). `pnpm dev` **no** aplica ese Authorizer: es solo Fastify en el host. Token y JWKS: [`../Authorizer`](../Authorizer).

El despliegue (API Gateway + esta función) vive en [`../Infra`](../Infra). Guía SAM: [`../Infra/README.md`](../Infra/README.md). Local con emulación AWS: [`../Infra/SAM-CLI.md`](../Infra/SAM-CLI.md).

## Capas

```text
src/
  schemas/saludo.ts     ← contrato (query GET / body POST)
  services/greeting.ts  ← lógica pura: buildGreeting(usuario)
  routes/saludo.ts      ← registra GET y POST; no arma el mensaje
  app.ts                ← factory Fastify + capa rate-limit
  config.ts             ← env → LayerOptions (Redis, JWT, cupos)
  handler.ts            ← borde AWS: @fastify/aws-lambda + cold start
  local.ts              ← arranque HTTP nativo (sin API Gateway)
```

Las rutas extraen `usuario` y delegan en el servicio. El handler no conoce el saludo: solo traduce eventos HTTP API (payload 2.0) a Fastify.

La capa [`@edgargmaya/fastify-layer`](https://www.npmjs.com/package/@edgargmaya/fastify-layer) se instala desde npmjs y se registra con `layerOptions()` (`include: ['/saludo']`). Decodifica el Bearer para la clave Redis (`username:plan:ip`) y aplica `@fastify/rate-limit`. Sin `REDIS_HOST` (`pnpm dev` / `sam local`) el store es memoria. En AWS, ElastiCache (TLS + AUTH) lo comparte entre instancias. esbuild empaqueta el plugin dentro de `dist/handler.js`.

## Scripts

Requisitos: Node.js 22+ y [pnpm](https://pnpm.io/) 11.

```bash
pnpm install
pnpm test        # Vitest: servicio + app.inject() (sin puerto ni AWS)
pnpm typecheck
pnpm build       # esbuild → dist/handler.js (lo que empaqueta SAM)
pnpm dev         # Fastify en http://127.0.0.1:3000
```

```bash
curl -s 'http://127.0.0.1:3000/saludo?usuario=Edgar'
curl -s -X POST http://127.0.0.1:3000/saludo \
  -H 'content-type: application/json' \
  -d '{"usuario":"Edgar"}'
```

`pnpm dev` es el ciclo rápido de la app. Para el mismo código *como Lambda + API Gateway*, usa `sam local` (ver SAM-CLI).
