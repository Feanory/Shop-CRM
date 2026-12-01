import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IS_PUBLIC_KEY, ROLES_KEY } from './auth.decorators.js';
import { UsersController } from './users.controller.js';

const ACTOR = { id: 1, name: 'Власник', login: 'owner', role: 'OWNER' as const };

describe('UsersController', () => {
  const users = { list: vi.fn(), create: vi.fn(), update: vi.fn(), setPassword: vi.fn(), remove: vi.fn() };
  let controller: UsersController;

  beforeEach(() => {
    vi.resetAllMocks();
    controller = new UsersController(users as never);
  });

  it('AC-21: list returns what the service returns', async () => {
    users.list.mockResolvedValue([{ id: 1 }]);

    expect(await controller.list()).toEqual([{ id: 1 }]);
    expect(users.list).toHaveBeenCalledTimes(1);
  });

  it('AC-22/AC-23/AC-24: create passes the body to the service and returns the created user', async () => {
    const body = { name: 'Іван', login: 'ivan', password: 'sklad2026', role: 'SELLER' };
    users.create.mockResolvedValue({ id: 3 });

    expect(await controller.create(body)).toEqual({ id: 3 });
    expect(users.create).toHaveBeenCalledWith(body);
  });

  it('AC-24a/AC-25/AC-28: update passes actor id, target id and body', async () => {
    const body = { isActive: false };
    users.update.mockResolvedValue({ id: 3 });

    expect(await controller.update(ACTOR, 3, body)).toEqual({ id: 3 });
    expect(users.update).toHaveBeenCalledWith(1, 3, body);
  });

  it('AC-26: setPassword passes actor id, target id and body', async () => {
    const body = { password: 'new-pass-22' };
    users.setPassword.mockResolvedValue({ ok: true });

    expect(await controller.setPassword(ACTOR, 3, body)).toEqual({ ok: true });
    expect(users.setPassword).toHaveBeenCalledWith(1, 3, body);
  });

  it('AC-27/AC-28: remove passes actor id and target id', async () => {
    users.remove.mockResolvedValue({ ok: true });

    expect(await controller.remove(ACTOR, 3)).toEqual({ ok: true });
    expect(users.remove).toHaveBeenCalledWith(1, 3);
  });

  it('propagates service errors', async () => {
    users.remove.mockRejectedValue(new Error('boom'));

    await expect(controller.remove(ACTOR, 3)).rejects.toThrow('boom');
  });

  describe('route metadata', () => {
    const reflector = new Reflector();
    const proto = UsersController.prototype;

    it('AC-8: the whole controller requires OWNER and is not public', () => {
      expect(reflector.get(ROLES_KEY, UsersController)).toEqual(['OWNER']);
      expect(reflector.get(IS_PUBLIC_KEY, UsersController)).toBeUndefined();
    });

    it('routes: GET/POST /users, PATCH /users/:id, PUT /users/:id/password, DELETE /users/:id', () => {
      // RequestMethod enum: GET 0, POST 1, PUT 2, DELETE 3, PATCH 4
      const route = (handler: object) => [Reflect.getMetadata('method', handler), Reflect.getMetadata('path', handler)];
      expect(Reflect.getMetadata('path', UsersController)).toBe('users');
      expect(route(proto.list)).toEqual([0, '/']);
      expect(route(proto.create)).toEqual([1, '/']);
      expect(route(proto.update)).toEqual([4, ':id']);
      expect(route(proto.setPassword)).toEqual([2, ':id/password']);
      expect(route(proto.remove)).toEqual([3, ':id']);
    });

    it('create answers 201 (no @HttpCode override)', () => {
      expect(Reflect.getMetadata('__httpCode__', proto.create)).toBeUndefined();
    });
  });
});
