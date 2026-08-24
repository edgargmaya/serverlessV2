export const tokenBodySchema = {
  type: 'object',
  required: ['grant_type', 'client_id', 'client_secret'],
  properties: {
    grant_type: { type: 'string', minLength: 1 },
    client_id: { type: 'string', minLength: 1 },
    client_secret: { type: 'string', minLength: 1 },
    username: { type: 'string' },
    password: { type: 'string' },
  },
};

export type TokenBody = {
  grant_type: string;
  client_id: string;
  client_secret: string;
  username?: string;
  password?: string;
};
