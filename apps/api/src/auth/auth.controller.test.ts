import 'reflect-metadata';
import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IS_PUBLIC_KEY } from './auth.decorators.js';
import { AuthController } from './auth.controller.js';
import type { Principal } from './auth-principal.js';
import { clearedSessionCookie, sessionCookie } from './session-cookie.js';

const USER = { id: 2, name: 'Олена', login: 'olena', role: 'SELLER' as const };
const USER_PRINCIPAL: Principal = { kind: 'user', user: USER, token: 'tok-current' };
const MCP_PRINCIPAL: Principal = { kind: 'mcp', role: 'OWNER' };

const createController = (cookieSecure = true) => {
  const auth = { login: vi.fn() };
  const sessions = { revoke: vi.fn() };
  const users = { changeOwnPassword: vi.fn() };
  const res = { setHeader: vi.fn() };
  const controller = new AuthController(auth as never, sessions as never, users as never, { cookieSecure });
  return { auth, sessions, users, res, controller };
};

describe('AuthController', () => {
  let ctx: ReturnType<typeof createController>;

  beforeEach(() => {
    ctx = createController();
    ctx.auth.login.mockResolvedValue({ user: USER, token: 'tok-new' });
    ctx.sessions.revoke.mockResolvedValue(undefined);
    ctx.users.changeOwnPassword.mockResolvedValue({ ok: true });
  });

  it('AC-1: login sets the session cookie and returns the user', async () => {
    const body = { login: 'olena', password: 'kasa2026!' };

    const result = await ctx.controller.login(body, ctx.res as never);

    expect(ctx.auth.login).toHaveBeenCalledWith(body);
    expect(ctx.res.setHeader).toHaveBeenCalledWith('Set-Cookie', sessionCookie('tok-new', { secure: true }));
    expect(result).toEqual(USER);
  });

  it('AC-1: login cookie is not Secure when config.cookieSecure is false', async () => {
    const plain = createController(false);
    plain.auth.login.mockResolvedValue({ user: USER, token: 'tok-new' });

    await plain.controller.login({}, plain.res as never);

    expect(plain.res.setHeader).toHaveBeenCalledWith('Set-Cookie', sessionCookie('tok-new', { secure: false }));
  });

  it('AC-2: a failed login sets no cookie', async () => {
    ctx.auth.login.mockRejectedValue(new Error('nope'));

    await expect(ctx.controller.login({}, ctx.res as never)).rejects.toThrow('nope');

    expect(ctx.res.setHeader).not.toHaveBeenCalled();
  });

  it('AC-5: logout revokes the current token, clears the cookie and returns ok', async () => {
    const result = await ctx.controller.logout(USER_PRINCIPAL, ctx.res as never);

    expect(ctx.sessions.revoke).toHaveBeenCalledWith('tok-current');
    expect(ctx.res.setHeader).toHaveBeenCalledWith('Set-Cookie', clearedSessionCookie());
    expect(result).toEqual({ ok: true });
  });

  it('AC-5: logout with a non-user principal revokes nothing but still clears the cookie', async () => {
    const result = await ctx.controller.logout(MCP_PRINCIPAL, ctx.res as never);

    expect(ctx.sessions.revoke).not.toHaveBeenCalled();
    expect(ctx.res.setHeader).toHaveBeenCalledWith('Set-Cookie', clearedSessionCookie());
    expect(result).toEqual({ ok: true });
  });

  it('AC-6: me returns the current user', () => {
    expect(ctx.controller.me(USER_PRINCIPAL)).toEqual(USER);
  });

  it('AC-34: me rejects the MCP principal with 403', () => {
    expect(() => ctx.controller.me(MCP_PRINCIPAL)).toThrow(ForbiddenException);
    expect(() => ctx.controller.me(MCP_PRINCIPAL)).toThrow('Недостатньо прав');
  });

  it('AC-29: password change passes user id, current token and body to the users service', async () => {
    const body = { currentPassword: 'old-pass-1', newPassword: 'new-pass-22' };

    const result = await ctx.controller.changePassword(USER_PRINCIPAL, body);

    expect(ctx.users.changeOwnPassword).toHaveBeenCalledWith(2, 'tok-current', body);
    expect(result).toEqual({ ok: true });
  });

  it('AC-29: password change rejects the MCP principal with 403 and changes nothing', async () => {
    await expect(ctx.controller.changePassword(MCP_PRINCIPAL, {})).rejects.toThrow(ForbiddenException);

    expect(ctx.users.changeOwnPassword).not.toHaveBeenCalled();
  });

  describe('route metadata', () => {
    const reflector = new Reflector();
    const proto = AuthController.prototype;

    it('AC-1: login is @Public, the other routes are not', () => {
      expect(reflector.get(IS_PUBLIC_KEY, proto.login)).toBe(true);
      expect(reflector.get(IS_PUBLIC_KEY, proto.logout)).toBeUndefined();
      expect(reflector.get(IS_PUBLIC_KEY, proto.me)).toBeUndefined();
      expect(reflector.get(IS_PUBLIC_KEY, proto.changePassword)).toBeUndefined();
      expect(reflector.get(IS_PUBLIC_KEY, AuthController)).toBeUndefined();
    });

    it('AC-1: routes are mounted at /auth/login, /auth/logout, /auth/me, /auth/password', () => {
      expect(Reflect.getMetadata('path', AuthController)).toBe('auth');
      expect(Reflect.getMetadata('path', proto.login)).toBe('login');
      expect(Reflect.getMetadata('path', proto.logout)).toBe('logout');
      expect(Reflect.getMetadata('path', proto.me)).toBe('me');
      expect(Reflect.getMetadata('path', proto.changePassword)).toBe('password');
    });

    it('login, logout and password answer 200, not 201', () => {
      expect(Reflect.getMetadata('__httpCode__', proto.login)).toBe(200);
      expect(Reflect.getMetadata('__httpCode__', proto.logout)).toBe(200);
      expect(Reflect.getMetadata('__httpCode__', proto.changePassword)).toBe(200);
    });
  });
});
