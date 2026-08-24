# Authorizer: OAuth 2.0 + JWT

Dos Lambdas en el mismo paquete, desplegadas en el **mismo stack SAM** ([`../Infra/template.yaml`](../Infra/template.yaml)):

| Función | Rol |
|---------|-----|
| **Auth Server** | Emite access_token JWT (login OAuth) y publica JWKS |
| **Authorizer** | API Gateway lo invoca en `/saludo`; verifica firma RS256 + `iss` + `aud` |

No reutiliza [`AuthServer`](../../AuthServer) (`oidc-provider` + código + PKCE + UI). Es un AS mínimo, OAuth 2.0, pensado para proteger esta API.

```text
Cliente
  │
  ├─ POST /oauth/token  (público)  →  access_token JWT
  ├─ GET  /jwks         (público)  →  clave pública RS256
  │
  └─ GET|POST /saludo + Authorization: Bearer <jwt>
        → HTTP API
            → AuthorizerFunction (¿firma, iss, aud, exp?)
            → GreetingFunction   (solo si isAuthorized)
```

## Contrato del JWT

| Claim | Valor |
|-------|--------|
| `alg` | **RS256** (asimétrico: el Authorizer **no** tiene la clave privada) |
| `iss` | `urn:serverless:auth` (`JWT_ISSUER`) |
| `aud` | `urn:serverless:saludo-api` (`JWT_AUDIENCE`) |
| `sub` | `user-alice` / `user-bob` (password) o `saludo-cli` (client_credentials) |
| `preferred_username` | `alice` / `bob` (solo grant password) |
| `plan` | `free` / `premium` |
| `exp` | 15 minutos (`ACCESS_TOKEN_TTL_SEC`) |

Issuer URN (no URL) para que un token de `sam local` y uno de AWS se verifiquen igual. El discovery arma `token_endpoint` y `jwks_uri` con el `Host` de la petición (así SAM no crea un ciclo Function ↔ HttpApi).

El Authorizer de API Gateway HTTP API **nativo** (JWKS por URL) exige un issuer HTTPS y discovery OIDC. Aquí usamos **Lambda Authorizer** (simple responses 2.0): misma verificación `jose`, claims en `context`, y funciona con issuer URN.

## Grants (OAuth 2.0)

`POST /oauth/token` — JSON o `application/x-www-form-urlencoded`. Cliente confidencial (`client_secret_post`).

| `grant_type` | Uso | Cuerpo extra |
|--------------|-----|----------------|
| `password` | Login de usuario (lab; OAuth 2.1 lo desaconseja en producción) | `username`, `password` |
| `client_credentials` | Máquina a máquina | — |

**No hay** authorization_code, PKCE, refresh ni UI. Eso vive en el AuthServer largo; aquí el token endpoint basta para proteger `/saludo`.

### Credenciales de laboratorio

| Actor | id / usuario | secreto |
|-------|----------------|---------|
| Cliente | `saludo-cli` | `saludo-cli-secret` |
| Usuario | `alice` | `alice123` (`plan=free`) |
| Usuario | `bob` | `bob123` (`plan=premium`) |

Contraseñas y secretos se comparan con **scrypt** + `timingSafeEqual`. El plaintext solo está en el código del lab.

### Ejemplo

```bash
# Token (público; Authorizer: NONE en SAM)
curl -sS -X POST http://127.0.0.1:3000/oauth/token \
  -H 'content-type: application/json' \
  -d '{
    "grant_type": "password",
    "client_id": "saludo-cli",
    "client_secret": "saludo-cli-secret",
    "username": "alice",
    "password": "alice123"
  }'

# API protegida
export AT='...'  # access_token de la respuesta
curl -sS -H "Authorization: Bearer ${AT}" \
  'http://127.0.0.1:3000/saludo?usuario=Edgar'
```

Sin Bearer, API Gateway responde **401** (falta identity source). Token inválido o caducado → Authorizer `isAuthorized: false` → **403**.

`pnpm dev` (puerto **4000**) solo levanta el Auth Server, **sin** Authorizer: sirve para emitir tokens. El cierre completo es `sam local start-api --env-vars env.json`.

## Capas

```text
src/
  shared/           config, JWKS en disco, errores OAuth
  services/         users, clients, issueToken (sin HTTP)
  auth-server/      Fastify: /oauth/token, /jwks, discovery
  authorizer/       handler Lambda: Bearer → jose.jwtVerify
keys/               private.jwk.json + public.jwk.json (gitignored; `ensure-keys`)
```

Claves RS256: `scripts/ensure-keys.mjs` (pnpm pretest/prebuild). El Makefile SAM copia la **privada** solo al artefacto del Auth Server; el Authorizer lleva únicamente la pública.

## Scripts

```bash
pnpm install
pnpm test
pnpm typecheck
pnpm build
pnpm dev          # Auth Server en :4000
```
