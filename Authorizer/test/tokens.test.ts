import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/shared/config.js';
import { OAuthError } from '../src/shared/oauth-error.js';
import { issueToken } from '../src/services/tokens.js';
import { verifyAccessToken } from '../src/authorizer/verify.js';

const config = loadConfig();

describe('issueToken + verifyAccessToken', () => {
  it('emite un JWT RS256 verificable con grant password', async () => {
    const issued = await issueToken(
      {
        grant_type: 'password',
        client_id: 'saludo-cli',
        client_secret: 'saludo-cli-secret',
        username: 'alice',
        password: 'alice123',
      },
      config,
    );

    expect(issued.token_type).toBe('Bearer');
    expect(issued.expires_in).toBe(config.accessTokenTtlSec);
    expect(issued.access_token.split('.')).toHaveLength(3);

    const identity = await verifyAccessToken(issued.access_token, config);
    expect(identity.sub).toBe('user-alice');
    expect(identity.username).toBe('alice');
    expect(identity.plan).toBe('free');
  });

  it('emite un JWT de cliente con client_credentials', async () => {
    const issued = await issueToken(
      {
        grant_type: 'client_credentials',
        client_id: 'saludo-cli',
        client_secret: 'saludo-cli-secret',
      },
      config,
    );
    const identity = await verifyAccessToken(issued.access_token, config);
    expect(identity.sub).toBe('saludo-cli');
    expect(identity.username).toBe('saludo-cli');
  });

  it('rechaza password incorrecto', async () => {
    await expect(
      issueToken(
        {
          grant_type: 'password',
          client_id: 'saludo-cli',
          client_secret: 'saludo-cli-secret',
          username: 'alice',
          password: 'wrong',
        },
        config,
      ),
    ).rejects.toBeInstanceOf(OAuthError);
  });

  it('rechaza client_secret incorrecto', async () => {
    await expect(
      issueToken(
        {
          grant_type: 'client_credentials',
          client_id: 'saludo-cli',
          client_secret: 'nope',
        },
        config,
      ),
    ).rejects.toMatchObject({ error: 'invalid_client', statusCode: 401 });
  });

  it('rechaza un token con audience distinta', async () => {
    const issued = await issueToken(
      {
        grant_type: 'password',
        client_id: 'saludo-cli',
        client_secret: 'saludo-cli-secret',
        username: 'bob',
        password: 'bob123',
      },
      config,
    );

    await expect(
      verifyAccessToken(issued.access_token, { ...config, audience: 'urn:other' }),
    ).rejects.toThrow();
  });
});
