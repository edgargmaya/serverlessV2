# Serverless V2

Copia del laboratorio SAM (HTTP API + saludo + OAuth/JWT + Redis), con la capa de validación de rate-limit **como paquete npm público**.

- Capa de validación: [`@edgargmaya/fastify-layer`](https://www.npmjs.com/package/@edgargmaya/fastify-layer) (`^0.1.0`)

| Directorio | Rol |
|------------|-----|
| [`Lambda`](./Lambda) | App Fastify que expone la ruta: `/saludo`. Configura los parametros de conexión a Redis, JWT y cupos. |
| [`Authorizer`](./Authorizer) | Auth Server + Lambda Authorizer JWT |
| [`Infra`](./Infra) | SAM (`template.yaml`, `sam local`, `sam deploy`) |

```bash
cd Lambda && pnpm install && pnpm test
cd ../Infra && sam build
```
