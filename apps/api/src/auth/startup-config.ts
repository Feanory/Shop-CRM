import { isValidLogin, normalizeLogin } from './user-input.js';

export interface AuthEnv {
  ownerLogin?: string;
  ownerPassword?: string;
  mcpToken?: string;
  cookieSecure: boolean;
}

type Env = Record<string, string | undefined>;

const MIN_MCP_TOKEN_LENGTH = 32;
const MIN_PASSWORD_LENGTH = 8;

const valueOrUndefined = (value: string | undefined): string | undefined => {
  if (value === undefined || value === '') {
    return undefined;
  }
  return value;
};

export const readAuthEnv = (env: Env): AuthEnv => {
  const mcpToken = valueOrUndefined(env.MCP_API_TOKEN);
  if (mcpToken !== undefined && mcpToken.length < MIN_MCP_TOKEN_LENGTH) {
    throw new Error('MCP_API_TOKEN must be at least 32 characters');
  }

  let cookieSecure = env.NODE_ENV === 'production';
  if (env.COOKIE_SECURE === 'true') {
    cookieSecure = true;
  }
  if (env.COOKIE_SECURE === 'false') {
    cookieSecure = false;
  }

  return {
    ownerLogin: valueOrUndefined(env.OWNER_LOGIN),
    ownerPassword: valueOrUndefined(env.OWNER_PASSWORD),
    mcpToken,
    cookieSecure,
  };
};

export const firstOwnerFromEnv = (env: Env): { login: string; password: string } | null => {
  const ownerLogin = valueOrUndefined(env.OWNER_LOGIN);
  const ownerPassword = valueOrUndefined(env.OWNER_PASSWORD);
  if (ownerLogin === undefined || ownerPassword === undefined) {
    return null;
  }
  const login = normalizeLogin(ownerLogin);
  if (!isValidLogin(login) || ownerPassword.length < MIN_PASSWORD_LENGTH) {
    return null;
  }
  return { login, password: ownerPassword };
};
