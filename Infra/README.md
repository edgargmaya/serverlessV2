# Infraestructura SAM: HTTP API + Lambda Fastify

Este directorio declara **API Gateway HTTP API**, la **Lambda** de saludo y el **Auth Server + Authorizer JWT**. El código de saludo está en [`../Lambda`](../Lambda); el de OAuth/JWT en [`../Authorizer`](../Authorizer). Si vienes de Terraform, este README sigue siendo el mapa SAM; el contrato OAuth está en el README del Authorizer.

Para instalar el CLI, emular Lambda en local y depurar: **[SAM-CLI.md](./SAM-CLI.md)**.

---

## 1. Qué es SAM (y qué no)

**AWS SAM** (Serverless Application Model) no es un proveedor paralelo a CloudFormation. Es un **dialecto / transform** encima de CloudFormation, pensado para Serverless (Lambda, API Gateway, SQS, SNS, DynamoDB, …).

El archivo canónico es `template.yaml`. Empieza así:

```yaml
AWSTemplateFormatVersion: '2010-09-09'
Transform: AWS::Serverless-2016-10-31
```

`Transform` le dice a CloudFormation: “antes de crear recursos, expande los tipos `AWS::Serverless::*` a recursos nativos (`AWS::Lambda::Function`, `AWS::IAM::Role`, `AWS::ApiGatewayV2::*`, log groups, permisos de invoke, …)”.

Analogía Terraform:

| Terraform | SAM / CloudFormation |
|-----------|----------------------|
| HCL (`.tf`) | YAML/JSON (`template.yaml`) |
| *provider* `hashicorp/aws` llama a la API de AWS | CloudFormation *es* el orquestador de AWS; SAM solo genera CFN |
| Módulo reutilizable | Nested stack / `AWS::Serverless::Application` (SAR) |
| `resource "aws_lambda_function"` | Tras el transform: `AWS::Lambda::Function` |
| Recurso de alto nivel (p. ej. un módulo `lambda-http-api`) | `AWS::Serverless::Function` + `Events` |
| `variable` / `output` | `Parameters` / `Outputs` |
| `terraform plan` | changeset de `sam deploy` (o `aws cloudformation deploy`) |
| `terraform apply` | `sam deploy` |
| State file (`.tfstate`) | State en CloudFormation (el *stack*); no hay state local |

No sustituyes Terraform por “otro motor”. Sustituyes **tú escribiendo IAM roles, log groups e integraciones a mano** por un atajo que CloudFormation expande en la cuenta.

SAM **no** gestiona todo AWS con la misma comodidad que Terraform. Brilla en el perímetro Serverless. VPC, RDS, org-level IAM, etc. siguen siendo más naturales en Terraform (o en CFN verboso). Es habitual: Terraform para la cuenta/red, SAM para el servicio Lambda.

---

## 2. El atajo: `AWS::Serverless::Function`

En Terraform, una Lambda detrás de un HTTP API suele ser varios recursos: función, rol, política de logs, API, stage, integración, ruta, permiso `lambda:InvokeFunction`.

En SAM, *este* proyecto lo resume así (recorte de [`template.yaml`](./template.yaml)):

```yaml
GreetingFunction:
  Type: AWS::Serverless::Function
  Properties:
    CodeUri: ../Lambda
    Handler: handler.handler
    Events:
      GetSaludo:
        Type: HttpApi
        Properties:
          ApiId: !Ref HttpApi
          Path: /saludo
          Method: GET
      PostSaludo:
        Type: HttpApi
        Properties:
          ApiId: !Ref HttpApi
          Path: /saludo
          Method: POST
```

Una función, **dos eventos HTTP** (GET y POST) hacia la **misma** Lambda. Fastify enruta por método; API Gateway solo admite esas dos combinaciones.

Lo que SAM genera por ti (equivalente a varios `resource` de TF):

- `AWS::Lambda::Function` (runtime Node 22, `x86_64` por defecto, handler `handler.handler`)
- `AWS::IAM::Role` de ejecución (CloudWatch Logs)
- `AWS::Logs::LogGroup` (según versión/política de SAM)
- Integración y rutas en API Gateway HTTP API (v2)
- Permiso para que el API invoque la función

Puedes ver el CFN expandido tras `sam build` en `.aws-sam/build/template.yaml`.

### HTTP API vs REST API

| | HTTP API (`HttpApi`, v2) | REST API (`Api`, v1) |
|--|--------------------------|----------------------|
| Costo / latencia | Menor | Mayor |
| Authorizers | JWT nativo, Lambda | IAM, Cognito, Lambda, API keys, WAF más clásico |
| Payload Lambda | `2.0` (este proyecto) | `1.0` por defecto |

Elegimos **HTTP API**: barato, nativo Serverless, y admite **Lambda Authorizer** cuando lo añadamos. No hay API key ni auth en este template.

---

## 3. `Globals`, `Parameters`, `Outputs`

### Globals ≈ default en un módulo TF

```yaml
Globals:
  Function:
    Timeout: 10
    MemorySize: 256
    Runtime: nodejs22.x
    Architectures:
      - !Ref LambdaArchitecture
```

Todo `AWS::Serverless::Function` del template hereda esto salvo override. Cuando el proyecto crezca (segunda Lambda, authorizer), no repites runtime ni timeout.

### Parameters ≈ `variable`

Este stack aún no declara `Parameters` (nada que parametrizar: una función, una región vía CLI). Cuando existan entornos:

```yaml
Parameters:
  Environment:
    Type: String
    Default: dev
    AllowedValues: [dev, prod]
```

Uso: `!Ref Environment` en nombres, o `sam deploy --parameter-overrides Environment=prod`. En Terraform sería `-var` / `tfvars`.

### Outputs ≈ `output`

```yaml
Outputs:
  ApiUrl:
    Value: !Sub 'https://${HttpApi}.execute-api.${AWS::Region}.amazonaws.com'
  SaludoUrl:
    Value: !Sub 'https://${HttpApi}.execute-api.${AWS::Region}.amazonaws.com/saludo'
```

Tras el deploy: `sam list stack-outputs` (o la consola de CloudFormation). `!Ref HttpApi` es el **API id**; `!Sub` interpola como un `format()` de TF. `!GetAtt` sería el equivalente a `aws_xxx.foo.arn`.

Intrínsecos que verás mucho:

| SAM/CFN | Terraform (idea) |
|---------|------------------|
| `!Ref Recurso` | `aws_xxx.foo.id` (o el valor “principal”) |
| `!GetAtt Recurso.Arn` | `aws_xxx.foo.arn` |
| `!Sub 'https://${HttpApi}...'` | `"https://${aws_apigatewayv2_api.this.id}..."` |
| `!If` / `Conditions` | `count` / `for_each` / ternarios (más limitado) |

---

## 4. Recorrido de *este* `template.yaml`

Orden de lectura recomendado:

1. **Transform** — activa SAM.
2. **`Parameters`** — `LambdaArchitecture` (default `x86_64` para `sam local` en PC Intel/AMD; en AWS, `--parameter-overrides LambdaArchitecture=arm64`). `JwtIssuer` / `JwtAudience` (claims `iss` / `aud` de los JWT).
3. **Globals.Function** — Node 22, 256 MB, 10 s. El Authorizer baja a 128 MB / 5 s.
4. **`HttpApi`** — stage `$default`. `Auth.DefaultAuthorizer: JwtLambdaAuthorizer` (Lambda REQUEST, payload 2.0, simple responses). Identity source: header `Authorization`. Cache `ReauthorizeEvery: 30` s.
   - Rutas del Auth Server marcan `Auth.Authorizer: NONE` (token, JWKS, discovery).
5. **`AuthorizerFunction`** — no tiene `Events` HTTP: solo la invoca API Gateway. SAM **no** crea solo el permiso de invoke (sí lo hace para rutas `Events`); por eso hay un `AWS::Lambda::Permission` explícito. Sin él el HTTP API responde **500**.
6. **`AuthServerFunction`** — `POST /oauth/token`, `GET /jwks`, `GET /.well-known/oauth-authorization-server`.
7. **`GreetingFunction`** — GET/POST `/saludo` + VPC (subnets privadas, sin NAT) + env Redis/JWT. Rate-limit en el plugin NPM.
8. **VPC + ElastiCache** — Redis 7 (`ReplicationGroup`, 1 nodo, TLS + AUTH). Store **compartido** entre instancias Lambda (no Redis Cluster mode / slots). Authorizer y Auth Server **fuera** de la VPC.
9. **Outputs** — `ApiUrl`, `SaludoUrl`, `TokenUrl`, `JwksUrl`, `RedisEndpoint`.

Diagrama del runtime:

```text
Cliente
  │  POST /oauth/token  (público)
  │  GET  /jwks         (público)
  │  GET|POST /saludo + Bearer JWT
  ▼
HTTP API
  ├─ token/jwks → AuthServerFunction
  └─ /saludo → AuthorizerFunction → GreetingFunction → Redis (ElastiCache)
```

---

## 5. Flujo de trabajo vs Terraform

| Quieres… | Terraform | SAM |
|----------|-----------|-----|
| Validar sintaxis | `terraform validate` | `sam validate` |
| Empaquetar código | script / CI / `archive_file` | **`sam build`** (aquí: Makefile + pnpm + esbuild) |
| Ver el plan | `terraform plan` | `sam deploy` muestra un *changeset* (con `confirm_changeset = true` en `samconfig.toml`) |
| Aplicar | `terraform apply` | `sam deploy` |
| Destruir | `terraform destroy` | `sam delete` |
| Local | emuladores ad hoc | **`sam local start-api` / `invoke`** (Docker) — [SAM-CLI.md](./SAM-CLI.md) |

Comandos de este repo (desde `Infra/`):

```bash
sam build
sam deploy          # usa samconfig.toml: stack serverless-saludo-v2, us-east-1
sam delete
```

La primera vez, `sam deploy --guided` rellena `samconfig.toml` si prefieres no usar el que ya está. `capabilities = CAPABILITY_IAM` es obligatorio: SAM crea el rol de la Lambda (en TF lo harías con `aws_iam_role`).

`resolve_s3 = true` — SAM crea/reutiliza un bucket de artefactos. En Terraform tú pondrías el zip en S3 a mano o con el provider.

---

## 6. `samconfig.toml`

Equivalente grosero a un backend + `terraform.tfvars` de *valores de invocación* (no de recursos):

- `stack_name = "serverless-saludo-v2"`
- `region = "us-east-1"`
- `confirm_changeset = true`
- `capabilities = "CAPABILITY_IAM"`

No hay secretos. Credenciales: perfil AWS del CLI (`AWS_PROFILE`, `aws configure`), igual que con Terraform.

---

## 7. Invocar el API desplegado

```bash
# Tras sam deploy, copia outputs
export API_URL="https://xxxxxxxx.execute-api.us-east-1.amazonaws.com"

AT="$(curl -sS -X POST "$API_URL/oauth/token" \
  -H 'content-type: application/json' \
  -d '{"grant_type":"password","client_id":"saludo-cli","client_secret":"saludo-cli-secret","username":"alice","password":"alice123"}' \
  | python3 -c 'import json,sys; print(json.load(sys.stdin)["access_token"])')"

curl -sS -H "Authorization: Bearer ${AT}" "$API_URL/saludo?usuario=Edgar"
# {"message":"Hola, Edgar"}
```

---

## 8. Lo que no hay (a propósito) y por dónde crece

- **authorization_code + PKCE + UI** — el AuthServer de laboratorio sí lo tiene; este AS es token + JWKS.
- **API keys / usage plans** — más de REST API; aquí el Bearer JWT es la puerta.
- **CI/CD** — `sam pipeline` o GitHub Action con `sam build && sam deploy`.
- **Redis Cluster mode (slots)** — el store es un ReplicationGroup de 1 nodo; basta para contadores compartidos entre Lambdas.

Cuando añadas recursos, el hábito SAM es: un `AWS::Serverless::Function` más, un `Event` más, o un `AWS::Serverless::HttpApi` `Auth`. El transform sigue generando el CFN ruidoso.
