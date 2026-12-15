import { timingSafeEqual } from 'node:crypto';
import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CodedException } from '../common/coded-exception.js';
import { IS_PUBLIC_KEY } from './auth.decorators.js';
import type { Principal } from './auth-principal.js';
import { SESSION_COOKIE, parseCookies, sessionCookie } from './session-cookie.js';
import { SessionsService } from './sessions.service.js';

export const AUTH_CONFIG = 'AUTH_CONFIG';

export interface AuthConfig {
  mcpToken?: string;
  cookieSecure: boolean;
}

interface AuthRequest {
  method: string;
  path: string;
  headers: Record<string, string | string[] | undefined>;
  principal?: Principal;
}

const tokenMatches = (given: string, expected: string | undefined): boolean => {
  if (!expected || !given) {
    return false;
  }
  const givenBuffer = Buffer.from(given);
  const expectedBuffer = Buffer.from(expected);
  if (givenBuffer.length !== expectedBuffer.length) {
    return false;
  }
  return timingSafeEqual(givenBuffer, expectedBuffer);
};

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionsService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const request = http.getRequest<AuthRequest>();
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const apiToken = request.headers['x-api-token'];
    if (apiToken !== undefined) {
      const given = Array.isArray(apiToken) ? apiToken[0] : apiToken;
      if (!tokenMatches(given ?? '', this.config.mcpToken)) {
        throw new CodedException('LOGIN_REQUIRED');
      }
      request.principal = { kind: 'mcp', role: 'OWNER' };
      return true;
    }

    const cookieHeader = request.headers.cookie;
    const cookies = parseCookies(Array.isArray(cookieHeader) ? cookieHeader.join('; ') : cookieHeader);
    const sessionToken = cookies[SESSION_COOKIE];
    if (sessionToken) {
      const user = await this.sessions.resolve(sessionToken);
      if (user) {
        request.principal = { kind: 'user', user, token: sessionToken };
        const isLogout = request.method === 'POST' && request.path === '/api/auth/logout';
        if (!isLogout) {
          const response = http.getResponse<{ setHeader: (name: string, value: string) => void }>();
          response.setHeader('Set-Cookie', sessionCookie(sessionToken, { secure: this.config.cookieSecure }));
        }
        return true;
      }
    }

    if (isPublic) {
      return true;
    }
    throw new CodedException('LOGIN_REQUIRED');
  }
}
