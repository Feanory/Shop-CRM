export const SESSION_COOKIE = 'crm_session';

const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60;

/** Parses a `Cookie` request header into a name -> value map (first value wins). */
export const parseCookies = (header: string | undefined): Record<string, string> => {
  const cookies: Record<string, string> = {};
  if (!header) {
    return cookies;
  }
  for (const pair of header.split(';')) {
    const separator = pair.indexOf('=');
    if (separator === -1) {
      continue;
    }
    const name = pair.slice(0, separator).trim();
    const value = pair.slice(separator + 1).trim();
    if (!name) {
      continue;
    }
    if (name in cookies) {
      continue;
    }
    cookies[name] = value;
  }
  return cookies;
};

/** `Set-Cookie` value that stores the session token. */
export const sessionCookie = (token: string, options: { secure: boolean }): string => {
  let cookie = `${SESSION_COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/api; Max-Age=${THIRTY_DAYS_SECONDS}`;
  if (options.secure) {
    cookie += '; Secure';
  }
  return cookie;
};

/** `Set-Cookie` value that removes the session cookie. */
export const clearedSessionCookie = (): string =>
  `${SESSION_COOKIE}=; HttpOnly; SameSite=Strict; Path=/api; Max-Age=0`;
