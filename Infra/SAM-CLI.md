# AWS SAM CLI: instalación, local y debug

El **AWS SAM CLI** (`sam`) empaqueta, despliega y —con Docker— **emula Lambda + API Gateway en tu máquina**. Esta guía es para Linux (el entorno de este repo) y para *este* proyecto (`Infra/` + `../Lambda`).

La teoría del template: [README.md](./README.md).

---

## 1. Qué resuelve el CLI (y qué no)

| Comando | Para qué |
|---------|----------|
| `sam build` | Compila/empaqueta cada función (aquí: Makefile → pnpm → esbuild) |
| `sam local start-api` | HTTP local que imita el HTTP API y dispara la Lambda en un contenedor |
| `sam local invoke` | Una invocación con un JSON de evento (sin servidor HTTP) |
| `sam local start-lambda` | Endpoint que habla el protocolo del runtime Lambda (menos habitual) |
| `sam deploy` | Sube el artefacto y aplica el stack CloudFormation |
| `sam logs` | Tail de CloudWatch de la función desplegada |
| `sam delete` | Tira el stack |

**No sustituye** las pruebas unitarias (`pnpm test` en `Lambda/`) ni `pnpm dev` (Fastify nativo, sin API Gateway ni runtime Lambda).

| | `pnpm dev` | `sam local start-api` |
|--|------------|------------------------|
| Qué corre | Node + Fastify en el host | Contenedor Lambda (Amazon Linux) + emulador API GW |
| Evento | HTTP real | Payload HTTP API 2.0 → `handler` |
| Docker | No | **Sí** |
| Velocidad | Alta | Más lenta (cold start de contenedor) |
| Cuándo | TDD, schemas, rutas | Contrato Lambda, env, timeout, logs como en AWS |

Usa `pnpm test` / `pnpm dev` al cambiar TypeScript. Usa `sam local` antes de `sam deploy` o al depurar el adaptador `@fastify/aws-lambda`.

---

## 2. Requisitos

1. **AWS CLI v2** y credenciales (`aws sts get-caller-identity`). Mismo modelo que Terraform: perfil, variables `AWS_*`, o SSO.
2. **Docker** (motor + permiso para tu usuario). `sam local *` **no funciona** sin un daemon Docker accesible.
3. **Node.js 22+** y **pnpm 11** en el host (el Makefile de la Lambda los usa durante `sam build`; no hace falta que el contenedor tenga pnpm).
4. **SAM CLI** (apartado siguiente).

Comprueba Docker:

```bash
docker info >/dev/null && echo "Docker OK"
```

---

## 3. Instalar SAM CLI en Linux

Documentación oficial: [Install the AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html).

### Opción recomendada: instalador de AWS (x86_64)

```bash
# Revisa la URL actual en la doc de AWS si el zip cambia de versión
wget https://github.com/aws/aws-sam-cli/releases/latest/download/aws-sam-cli-linux-x86_64.zip
unzip aws-sam-cli-linux-x86_64.zip -d sam-installation
sudo ./sam-installation/install
sam --version
```

Arquitectura ARM (Graviton en el host): usa el zip `arm64` de la misma página de releases.

### Otras vías

- **pipx**: `pipx install aws-sam-cli` — cómodo, a veces va unas versiones detrás.
- **Homebrew** (`brew install aws-sam-cli`) si ya usas brew en Linux.

Post-instalación: `sam --info` (Python, sistema, versión).

### Actualizar / desinstalar

```bash
sudo ./sam-installation/install --update
# o
sudo sam-installation/install --uninstall
```

(El directorio `sam-installation` es el del zip descomprimido.)

---

## 4. Configurar AWS

SAM no trae su propio login. Usa el default chain del AWS CLI:

```bash
aws configure            # Access Key, secret, región
# o
export AWS_PROFILE=tu-perfil
export AWS_REGION=us-east-1
```

Este proyecto despliega en **us-east-1** (`samconfig.toml`). Alinea el perfil con esa región para no crear el API en otra.

No hace falta un token de API Gateway. Las llamadas locales y las del API desplegado son públicas hasta que exista el authorizer.

---

## 5. `sam build` en este repo

Siempre desde **`Serverless/Infra`**:

```bash
cd /home/edgar/Programming/Serverless/Infra
sam build
```

Qué ocurre:

1. SAM lee `template.yaml`, ve `GreetingFunction` con `Metadata.BuildMethod: makefile`.
2. En `../Lambda` ejecuta `make build-GreetingFunction` con `ARTIFACTS_DIR` apuntando a `.aws-sam/build/GreetingFunction`.
3. El Makefile: `pnpm install --frozen-lockfile` → `pnpm build` → copia `dist/handler.js` (+ source map).

Artefactos: `Infra/.aws-sam/` (gitignored). El template procesado queda en `.aws-sam/build/template.yaml`.

Si cambias TypeScript, **vuelve a `sam build`** antes de `sam local` / `sam deploy`. El emulador usa el bundle, no `src/`.

`--use-container` (build dentro de Docker) **no** es el camino de este Makefile: la imagen de build de SAM no trae pnpm. Construye en el host (este flujo).

---

## 6. API local: `sam local start-api`

Tras un `sam build` exitoso:

```bash
cd /home/edgar/Programming/Serverless/Infra
sam local start-api
```

Por defecto escucha **http://127.0.0.1:3000**. `/saludo` pasa por el Authorizer; `/oauth/token` y `/jwks` son públicos.

```bash
sam local start-api --env-vars env.json
```

`env.json` alinea `JWT_ISSUER` / `JWT_AUDIENCE` y pone `PUBLIC_BASE_URL=http://127.0.0.1:3000` (discovery).

```bash
AT="$(curl -sS -X POST http://127.0.0.1:3000/oauth/token \
  -H 'content-type: application/json' \
  -d '{"grant_type":"password","client_id":"saludo-cli","client_secret":"saludo-cli-secret","username":"alice","password":"alice123"}' \
  | python3 -c 'import json,sys; print(json.load(sys.stdin)["access_token"])')"

curl -sS -H "Authorization: Bearer ${AT}" 'http://127.0.0.1:3000/saludo?usuario=Edgar'
```

Sin header: **401**. Token inválido: **403**.

Útil:

```bash
sam local start-api --port 3001
sam local start-api --warm-containers EAGER   # menos cold start entre requests
sam local start-api --env-vars env.json       # cuando existan variables de entorno
```

La primera invocación descarga la imagen `public.ecr.aws/lambda/nodejs:22` (o similar) y tarda. Siguientes, más rápidas si el contenedor sigue vivo.

Ctrl+C para parar. Logs de Fastify/Lambda salen en esa terminal (CloudWatch “de mentira”).

---

## 7. Una invocación: `sam local invoke`

Sin servidor HTTP: metes el evento que API Gateway mandaría a Lambda. En [`events/`](./events/) hay payloads **HTTP API 2.0**:

```bash
cd /home/edgar/Programming/Serverless/Infra
sam build
sam local invoke GreetingFunction -e events/get-saludo.json
sam local invoke GreetingFunction -e events/post-saludo.json
sam local invoke AuthServerFunction --env-vars env.json -e events/post-token.json
```

La salida es el objeto de respuesta Lambda (`statusCode`, `headers`, `body`), no un `curl` amigable. Sirve para depurar el adaptador y el schema sin abrir puerto.

Edita los JSON para probar 400 (quita `usuario` del query o del `body`).

---

## 8. Debug (breakpoint en TypeScript)

SAM puede abrir un inspector Node en el contenedor:

```bash
sam local invoke GreetingFunction -e events/get-saludo.json --debug-port 5858
# o
sam local start-api --debug-port 5858
```

La invocación **espera** a que un debugger se enganche.

En Cursor / VS Code, `launch.json` típico (attach):

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Attach SAM local",
      "type": "node",
      "request": "attach",
      "address": "localhost",
      "port": 5858,
      "localRoot": "${workspaceFolder}/Serverless/Lambda",
      "remoteRoot": "/var/task",
      "protocol": "inspector"
    }
  ]
}
```

El bundle de esbuild lleva **sourcemap** (`dist/handler.js.map` se copia en el Makefile), así que los breakpoints pueden resolver a `src/`. Si el attach no mapea, coloca el breakpoint en el JS generado o revisa `localRoot`/`remoteRoot`.

`pnpm dev` + debugger de Node (`tsx`) es más simple para lógica de rutas; reserva `--debug-port` para el borde Lambda (evento, `context`, cold start).

---

## 9. Despliegue y logs en AWS

```bash
cd /home/edgar/Programming/Serverless/Infra
sam build
sam deploy
```

`samconfig.toml` ya define stack `serverless-saludo-v2`, región `us-east-1`, `CAPABILITY_IAM` y confirmación del changeset (equivalente a revisar un `plan`).

Primera vez en otra cuenta/región:

```bash
sam deploy --guided
```

Logs en vivo de la función desplegada:

```bash
sam logs -n GreetingFunction --stack-name serverless-saludo-v2 --tail
```

Borrar el laboratorio:

```bash
sam delete --stack-name serverless-saludo-v2
```

---

## 10. Problemas frecuentes

| Síntoma | Qué mirar |
|---------|-----------|
| `sam local`: no encuentra Docker | Daemon arrancado; tu usuario en el grupo `docker`; no usar solo rootless mal configurado |
| `start-api` **502** / "Internal server error" y el log dice `authorization token has expired` | Token viejo de **ECR Public**. Ver apartado siguiente. |
| `start-api` 502 y el log habla de `aws-lambda-rie-arm64` | El template pedía **arm64** y el host es **x86_64**. SAM construye la imagen de emulación para la arch de la función. Este repo usa `LambdaArchitecture` (default `x86_64`). Tras cambiarlo: `sam build` de nuevo. |
| `start-api` 404 en `/saludo` | `sam build` desactualizado; lanzas `sam` fuera de `Infra/` |
| `CustomMakeBuilder:Resolver - Path resolution for runtime: provided of binary: make` | En esa máquina **no hay GNU Make**. SAM usa `Metadata.BuildMethod: makefile` (pnpm). Instalar `make` y dejarlo en el `PATH`. Ver apartado siguiente. |
| Makefile / `pnpm: not found` | pnpm en `PATH` del mismo shell que corre `sam build` |
| `ERR_PNPM_NO_MATCHING_VERSION` / no encuentra `@edgargmaya/fastify-layer` | El paquete se publica en npmjs. Comprueba red y que `Lambda/package.json` apunte a `^0.1.0` (u otra versión publicada). |
| `pnpm install --frozen-lockfile` falla | Falta `Lambda/pnpm-lock.yaml` o cambiaste deps sin `pnpm install` |
| Timeout local | `--debug-port` sin attach: la invocación espera al debugger |
| Credenciales en `sam deploy` | `aws sts get-caller-identity`; región vs `samconfig.toml` |
| Build con `--use-container` | No usar aquí: la imagen no tiene pnpm; el Makefile es host-side |

### `make` no encontrado (`CustomMakeBuilder:Resolver`)

`sam build` no llega a ejecutar pnpm: el builder `makefile` busca el binario `make` y, si no está, aborta con:

```text
Error: CustomMakeBuilder:Resolver - Path resolution for runtime: provided of binary: make was not successful
```

En Debian/Ubuntu (la otra máquina):

```bash
sudo apt update
sudo apt install -y make
# suele venir en:
sudo apt install -y build-essential
make --version
```

También hacen falta **Node 22+** y **pnpm 11** en el mismo `PATH` (el Makefile corre `pnpm install` / `pnpm build` en el host, no dentro de Docker).

```bash
node -v    # v22.x
pnpm -v
which make
cd /home/edgarmaya/Documents/relish/serverless/Infra
sam build
```

---

### Token ECR Public caducado (`sam local` → 502)

No es un error de Fastify: el emulador de API Gateway local responde 502 porque **no pudo crear el contenedor Lambda**. En el terminal de `sam local start-api` verás:

```text
Local image was not found.
Building image......Docker build error: error from registry:
Your authorization token has expired. Reauthenticate and try again.
... "GET /saludo?usuario=Edgar HTTP/1.1" 502
```

Arreglo (logout de ECR Public; el Hub u otros registries no se tocan):

```bash
docker logout public.ecr.aws
docker pull public.ecr.aws/lambda/nodejs:22
```

Si más adelante necesitas autenticarte otra vez (límites de pull anónimo):

```bash
aws ecr-public get-login-password --region us-east-1 \
  | docker login --username AWS --password-stdin public.ecr.aws
```

Ese token también caduca; cuando vuelva a pasar, `docker logout public.ecr.aws` otra vez. Luego `sam local start-api` y reintenta el `curl`.

---

## 11. Orden de trabajo recomendado

1. `cd ../Lambda && pnpm test && pnpm dev` — unidad y HTTP nativo.
2. `cd ../Infra && sam build && sam local invoke GreetingFunction -e events/get-saludo.json`
3. `sam local start-api` + `curl` como en producción.
4. `sam deploy` y `sam logs --tail`.

Eso es sacarle el máximo al CLI sin mezclar responsabilidades: Vitest prueba la app; SAM local prueba el empaquetado y el contrato Lambda.
