/**
 * Configuración del Auth Server y del Authorizer.
 * Issuer y audience estables (URN) para que un token de sam local valga igual en AWS.
 */

export type AppConfig = {
  issuer: string;
  audience: string;
  accessTokenTtlSec: number;
  publicBaseUrl: string;
};

export function loadConfig(): AppConfig {
  return {
    issuer: process.env.JWT_ISSUER ?? 'urn:serverless:auth',
    audience: process.env.JWT_AUDIENCE ?? 'urn:serverless:saludo-api',
    accessTokenTtlSec: Number(process.env.ACCESS_TOKEN_TTL_SEC ?? 900),
    publicBaseUrl: process.env.PUBLIC_BASE_URL ?? 'http://127.0.0.1:3000',
  };
}
