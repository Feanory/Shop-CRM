import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Public } from './auth.decorators.js';
import { AuthGuard } from './auth.guard.js';
import { sessionCookie } from './session-cookie.js';

class Routes {
  normal() {}

  @Public()
  open() {}
}

const MCP_TOKEN = 'm'.repeat(40);
const user = { id: 2, name: 'Олена', login: 'olena', role: 'SELLER' };

interface Req {
  method?: string;
  path?: string;
  headers?: Record<string, string>;
}

const build = (req: Req, handler: () => void = Routes.prototype.normal) => {
  const path = req.path ?? '/api/products';
  const request: Record<string, unknown> = {
    method: req.method ?? 'GET',
    path,
    url: path,
    headers: req.headers ?? {},
    body: {},
    query: {},
  };
  const response = { setHeader: vi.fn(), append: vi.fn() };
  const context = {
    getHandler: () => handler,
    getClass: () => Routes,
    switchToHttp: () => ({ getRequest: () => request, getResponse: () => response }),
  } as never;
  return { request, response, context };
};

describe('AuthGuard', () => {
  const sessions = { resolve: vi.fn() };
  let guard: AuthGuard;

  const makeGuard = (config: { mcpToken?: string; cookieSecure: boolean }) =>
    new AuthGuard(new Reflector(), sessions as never, config);

  beforeEach(() => {
    vi.resetAllMocks();
    sessions.resolve.mockResolvedValue(user);
    guard = makeGuard({ mcpToken: MCP_TOKEN, cookieSecure: false });
  });

  describe('no credentials', () => {
    it('AC-7: rejects a protected route with 401 «Потрібен вхід»', async () => {
      const { context } = build({});
      await expect(guard.canActivate(context)).rejects.toThrow(new UnauthorizedException('Потрібен вхід'));
    });

    it('lets a @Public route through without a principal', async () => {
      const { context, request } = build({ method: 'POST', path: '/api/auth/login' }, Routes.prototype.open);
      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(request.principal).toBeUndefined();
    });

    it('rejects a cookie that does not resolve to a session', async () => {
      sessions.resolve.mockResolvedValue(null);
      const { context, response } = build({ headers: { cookie: 'crm_session=stale' } });
      await expect(guard.canActivate(context)).rejects.toThrow(new UnauthorizedException('Потрібен вхід'));
      expect(sessions.resolve).toHaveBeenCalledWith('stale');
      expect(response.setHeader).not.toHaveBeenCalled();
    });

    it('rejects when other cookies are present but not crm_session', async () => {
      const { context } = build({ headers: { cookie: 'theme=dark' } });
      await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
      expect(sessions.resolve).not.toHaveBeenCalled();
    });

    it('a @Public route with a valid cookie still gets the principal', async () => {
      const { context, request } = build(
        { method: 'POST', path: '/api/auth/login', headers: { cookie: 'crm_session=tok' } },
        Routes.prototype.open,
      );
      await guard.canActivate(context);
      expect(request.principal).toEqual({ kind: 'user', user, token: 'tok' });
    });

    it('a @Public route with a stale cookie is still let through', async () => {
      sessions.resolve.mockResolvedValue(null);
      const { context, request } = build({ headers: { cookie: 'crm_session=stale' } }, Routes.prototype.open);
      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(request.principal).toBeUndefined();
    });
  });

  describe('session cookie', () => {
    it('AC-4: sets the principal to { kind: user, user, token }', async () => {
      const { context, request } = build({ headers: { cookie: 'crm_session=tok123' } });
      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(sessions.resolve).toHaveBeenCalledWith('tok123');
      expect(request.principal).toEqual({ kind: 'user', user, token: 'tok123' });
    });

    it('AC-4: re-sets the cookie with the same token (sliding)', async () => {
      const { context, response } = build({ headers: { cookie: 'crm_session=tok123' } });
      await guard.canActivate(context);
      expect(response.setHeader).toHaveBeenCalledWith('Set-Cookie', sessionCookie('tok123', { secure: false }));
    });

    it('adds Secure to the sliding cookie when configured', async () => {
      guard = makeGuard({ cookieSecure: true });
      const { context, response } = build({ headers: { cookie: 'crm_session=tok123' } });
      await guard.canActivate(context);
      expect(response.setHeader).toHaveBeenCalledWith('Set-Cookie', sessionCookie('tok123', { secure: true }));
    });

    it('does not re-set the cookie on POST /api/auth/logout', async () => {
      const { context, response, request } = build({
        method: 'POST',
        path: '/api/auth/logout',
        headers: { cookie: 'crm_session=tok123' },
      });
      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(request.principal).toEqual({ kind: 'user', user, token: 'tok123' });
      expect(response.setHeader).not.toHaveBeenCalled();
      expect(response.append).not.toHaveBeenCalled();
    });

    it('still re-sets the cookie on GET /api/auth/me', async () => {
      const { context, response } = build({ path: '/api/auth/me', headers: { cookie: 'crm_session=tok123' } });
      await guard.canActivate(context);
      expect(response.setHeader).toHaveBeenCalledTimes(1);
    });
  });

  describe('X-Api-Token (MCP)', () => {
    it('AC-33: a matching token gives the MCP principal', async () => {
      const { context, request } = build({ headers: { 'x-api-token': MCP_TOKEN } });
      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(request.principal).toEqual({ kind: 'mcp', role: 'OWNER' });
      expect(sessions.resolve).not.toHaveBeenCalled();
    });

    it('does not set a cookie for MCP', async () => {
      const { context, response } = build({ headers: { 'x-api-token': MCP_TOKEN } });
      await guard.canActivate(context);
      expect(response.setHeader).not.toHaveBeenCalled();
    });

    it('AC-35: a wrong token next to a valid cookie is 401 (cookie ignored)', async () => {
      const { context, request } = build({
        headers: { 'x-api-token': 'wrong-token', cookie: 'crm_session=tok123' },
      });
      await expect(guard.canActivate(context)).rejects.toThrow(new UnauthorizedException('Потрібен вхід'));
      expect(sessions.resolve).not.toHaveBeenCalled();
      expect(request.principal).toBeUndefined();
    });

    it('rejects a token of a different length without throwing a RangeError', async () => {
      const { context } = build({ headers: { 'x-api-token': 'short' } });
      await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
    });

    it('AC-35: a token is 401 when MCP_API_TOKEN is not configured', async () => {
      guard = makeGuard({ cookieSecure: false });
      const { context } = build({ headers: { 'x-api-token': MCP_TOKEN } });
      await expect(guard.canActivate(context)).rejects.toThrow(new UnauthorizedException('Потрібен вхід'));
    });

    it('an empty token header does not match an empty configured token', async () => {
      guard = makeGuard({ mcpToken: '', cookieSecure: false });
      const { context } = build({ headers: { 'x-api-token': '' } });
      await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
    });

    it('a wrong token is 401 even on a @Public route', async () => {
      const { context } = build({ headers: { 'x-api-token': 'wrong-token' } }, Routes.prototype.open);
      await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
    });
  });
});
