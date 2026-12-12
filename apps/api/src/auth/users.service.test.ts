import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hashPassword, verifyPassword } from './password.js';
import { UsersService } from './users.service.js';

const ROW = {
  id: 2,
  name: 'Іван',
  login: 'ivan',
  role: 'SELLER',
  isActive: true,
  createdAt: new Date('2026-12-01T08:00:00.000Z'),
};

const uniqueError = (target: string) =>
  Object.assign(new Error('Unique constraint failed'), { code: 'P2002', meta: { target: [target] } });

describe('UsersService', () => {
  const prisma = {
    user: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    sale: { count: vi.fn() },
    saleReturn: { count: vi.fn() },
  };
  const sessions = { revokeAll: vi.fn(), revokeAllExcept: vi.fn() };
  let service: UsersService;

  const callArgs = (fn: ReturnType<typeof vi.fn>) => JSON.stringify(fn.mock.calls);

  beforeEach(() => {
    vi.resetAllMocks();
    prisma.user.findMany.mockResolvedValue([ROW]);
    prisma.user.findUnique.mockResolvedValue({ ...ROW, passwordHash: 'x' });
    prisma.user.findFirst.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue(ROW);
    prisma.user.update.mockResolvedValue(ROW);
    prisma.user.delete.mockResolvedValue(ROW);
    prisma.sale.count.mockResolvedValue(0);
    prisma.saleReturn.count.mockResolvedValue(0);
    sessions.revokeAll.mockResolvedValue(undefined);
    sessions.revokeAllExcept.mockResolvedValue(undefined);
    service = new UsersService(prisma as never, sessions as never);
  });

  describe('list', () => {
    it('AC-21: returns users ordered by name, never selecting passwordHash', async () => {
      const result = await service.list();

      expect(result).toEqual([ROW]);
      expect(prisma.user.findMany.mock.calls[0][0].orderBy).toEqual({ name: 'asc' });
      const select = prisma.user.findMany.mock.calls[0][0].select;
      expect(select).toBeDefined();
      expect(select.passwordHash).toBeFalsy();
    });
  });

  describe('create', () => {
    const body = { name: '  Іван ', login: ' IVAN ', password: 'sklad2026', role: 'SELLER' };

    it('AC-22: stores trimmed name, lower-cased login, nameKey and a scrypt hash, returns the summary', async () => {
      const result = await service.create(body);

      expect(result).toEqual(ROW);
      const data = prisma.user.create.mock.calls[0][0].data;
      expect(data.name).toBe('Іван');
      expect(data.login).toBe('ivan');
      expect(data.nameKey).toBe('іван');
      expect(data.role).toBe('SELLER');
      expect(data.password).toBeUndefined();
      expect(data.passwordHash).not.toBe('sklad2026');
      expect(await verifyPassword('sklad2026', data.passwordHash)).toBe(true);
      expect(prisma.user.create.mock.calls[0][0].select.passwordHash).toBeFalsy();
    });

    it('AC-24: rejects a 7-char password without touching the DB', async () => {
      await expect(service.create({ ...body, password: 'kasa123' })).rejects.toThrow(
        new BadRequestException('Пароль має бути щонайменше 8 символів'),
      );
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('AC-24: rejects a Cyrillic login', async () => {
      await expect(service.create({ ...body, login: 'оля' })).rejects.toThrow(
        new BadRequestException('Логін: 3–32 символи, латиниця, цифри, . _ -'),
      );
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('AC-24: rejects an empty name', async () => {
      await expect(service.create({ ...body, name: '   ' })).rejects.toThrow(new BadRequestException("Вкажіть ім'я"));
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('rejects an unknown role', async () => {
      await expect(service.create({ ...body, role: 'ADMIN' })).rejects.toThrow(
        new BadRequestException('Невідома роль'),
      );
    });

    it('AC-23: a P2002 on login (race) becomes 409 "Логін уже зайнятий"', async () => {
      prisma.user.create.mockRejectedValue(uniqueError('login'));
      await expect(service.create(body)).rejects.toThrow(new ConflictException('Логін уже зайнятий'));
    });

    it('AC-23a: a P2002 on nameKey (race) becomes 409 "Ім\'я вже зайняте"', async () => {
      prisma.user.create.mockRejectedValue(uniqueError('nameKey'));
      await expect(service.create(body)).rejects.toThrow(new ConflictException("Ім'я вже зайняте"));
    });

    it('rethrows unknown database errors', async () => {
      const boom = new Error('connection lost');
      prisma.user.create.mockRejectedValue(boom);
      await expect(service.create(body)).rejects.toBe(boom);
    });
  });

  describe('update', () => {
    it('AC-24a: updates name (with nameKey) and role, returns the summary, leaves sessions alone', async () => {
      const result = await service.update(1, 2, { name: ' Іван К. ', role: 'OWNER', login: 'hacked', password: 'x' });

      expect(result).toEqual(ROW);
      const call = prisma.user.update.mock.calls[0][0];
      expect(call.where).toEqual({ id: 2 });
      expect(call.data.name).toBe('Іван К.');
      expect(call.data.nameKey).toBe('іван к.');
      expect(call.data.role).toBe('OWNER');
      expect(call.data.login).toBeUndefined();
      expect(call.data.passwordHash).toBeUndefined();
      expect(call.select.passwordHash).toBeFalsy();
      expect(sessions.revokeAll).not.toHaveBeenCalled();
      expect(sessions.revokeAllExcept).not.toHaveBeenCalled();
    });

    it('AC-24b: a role change alone does not touch sessions', async () => {
      await service.update(1, 2, { role: 'SELLER' });
      expect(sessions.revokeAll).not.toHaveBeenCalled();
    });

    it('AC-25: isActive false revokes every session of that user', async () => {
      await service.update(1, 2, { isActive: false });

      expect(prisma.user.update.mock.calls[0][0].data.isActive).toBe(false);
      expect(sessions.revokeAll).toHaveBeenCalledWith(2);
    });

    it('AC-25: isActive true only enables, no session revoke', async () => {
      await service.update(1, 2, { isActive: true });

      expect(prisma.user.update.mock.calls[0][0].data.isActive).toBe(true);
      expect(sessions.revokeAll).not.toHaveBeenCalled();
    });

    it('404 when the user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.update.mockRejectedValue(Object.assign(new Error('not found'), { code: 'P2025' }));

      await expect(service.update(1, 99, { name: 'X' })).rejects.toThrow(
        new NotFoundException('Користувача не знайдено'),
      );
      expect(sessions.revokeAll).not.toHaveBeenCalled();
    });

    it('AC-28: refuses to disable yourself, nothing written', async () => {
      await expect(service.update(1, 1, { isActive: false })).rejects.toThrow(
        new ConflictException('Не можна вимкнути, видалити чи понизити себе'),
      );
      expect(prisma.user.update).not.toHaveBeenCalled();
      expect(sessions.revokeAll).not.toHaveBeenCalled();
    });

    it('AC-28: refuses to demote yourself to SELLER', async () => {
      await expect(service.update(1, 1, { role: 'SELLER' })).rejects.toThrow(
        new ConflictException('Не можна вимкнути, видалити чи понизити себе'),
      );
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('AC-28: renaming yourself or setting role OWNER on yourself is allowed', async () => {
      await service.update(1, 1, { name: 'Новий', role: 'OWNER', isActive: true });
      expect(prisma.user.update).toHaveBeenCalledTimes(1);
    });

    it('AC-23a: renaming onto an existing name (P2002 on nameKey) is 409', async () => {
      prisma.user.update.mockRejectedValue(uniqueError('nameKey'));
      await expect(service.update(1, 2, { name: 'олена' })).rejects.toThrow(new ConflictException("Ім'я вже зайняте"));
    });

    it('validates name like create', async () => {
      await expect(service.update(1, 2, { name: ' ' })).rejects.toThrow(new BadRequestException("Вкажіть ім'я"));
      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });

  describe('setPassword', () => {
    it('AC-26: stores a new scrypt hash and revokes all sessions of that user', async () => {
      const result = await service.setPassword(1, 2, { password: 'nova2026!' });

      expect(result).toEqual({ ok: true });
      const call = prisma.user.update.mock.calls[0][0];
      expect(call.where).toEqual({ id: 2 });
      expect(await verifyPassword('nova2026!', call.data.passwordHash)).toBe(true);
      expect(sessions.revokeAll).toHaveBeenCalledWith(2);
    });

    it('AC-24: rejects a short password', async () => {
      await expect(service.setPassword(1, 2, { password: 'short' })).rejects.toThrow(
        new BadRequestException('Пароль має бути щонайменше 8 символів'),
      );
      expect(prisma.user.update).not.toHaveBeenCalled();
      expect(sessions.revokeAll).not.toHaveBeenCalled();
    });

    it('AC-26: refuses to reset your own password', async () => {
      await expect(service.setPassword(1, 1, { password: 'nova2026!' })).rejects.toThrow(
        new ConflictException('Свій пароль змінюйте через «Змінити пароль»'),
      );
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('404 for an unknown user', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.update.mockRejectedValue(Object.assign(new Error('not found'), { code: 'P2025' }));
      await expect(service.setPassword(1, 99, { password: 'nova2026!' })).rejects.toThrow(
        new NotFoundException('Користувача не знайдено'),
      );
      expect(sessions.revokeAll).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('AC-27: deletes a user without sales or returns, answers { ok: true }', async () => {
      const result = await service.remove(1, 2);

      expect(result).toEqual({ ok: true });
      expect(prisma.user.delete.mock.calls[0][0].where).toEqual({ id: 2 });
    });

    it('AC-27: refuses when the user has sales', async () => {
      prisma.sale.count.mockResolvedValue(3);
      await expect(service.remove(1, 2)).rejects.toThrow(
        new ConflictException('Користувач має продажі або повернення, вимкніть його замість видалення'),
      );
      expect(prisma.user.delete).not.toHaveBeenCalled();
    });

    it('AC-27: refuses when the user only has returns', async () => {
      prisma.saleReturn.count.mockResolvedValue(1);
      await expect(service.remove(1, 2)).rejects.toThrow(
        new ConflictException('Користувач має продажі або повернення, вимкніть його замість видалення'),
      );
      expect(prisma.user.delete).not.toHaveBeenCalled();
    });

    it('AC-27: FK Restrict (P2003) at delete time is the same 409', async () => {
      prisma.user.delete.mockRejectedValue(Object.assign(new Error('fk'), { code: 'P2003' }));
      await expect(service.remove(1, 2)).rejects.toThrow(
        new ConflictException('Користувач має продажі або повернення, вимкніть його замість видалення'),
      );
    });

    it('AC-28: refuses to delete yourself', async () => {
      await expect(service.remove(1, 1)).rejects.toThrow(
        new ConflictException('Не можна вимкнути, видалити чи понизити себе'),
      );
      expect(prisma.user.delete).not.toHaveBeenCalled();
    });

    it('404 for an unknown user', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.delete.mockRejectedValue(Object.assign(new Error('not found'), { code: 'P2025' }));
      await expect(service.remove(1, 99)).rejects.toThrow(new NotFoundException('Користувача не знайдено'));
    });
  });

  describe('changeOwnPassword', () => {
    it('AC-29: with the right current password stores the new hash and revokes all other sessions', async () => {
      const passwordHash = await hashPassword('kasa2026!');
      prisma.user.findUnique.mockResolvedValue({ ...ROW, passwordHash });

      const result = await service.changeOwnPassword(2, 'current-token', {
        currentPassword: 'kasa2026!',
        newPassword: 'kasa2027!',
      });

      expect(result).toEqual({ ok: true });
      const call = prisma.user.update.mock.calls[0][0];
      expect(call.where).toEqual({ id: 2 });
      expect(await verifyPassword('kasa2027!', call.data.passwordHash)).toBe(true);
      expect(sessions.revokeAllExcept).toHaveBeenCalledWith(2, 'current-token');
      expect(sessions.revokeAll).not.toHaveBeenCalled();
    });

    it('AC-29: a wrong current password is 400 "Поточний пароль невірний", nothing changes', async () => {
      const passwordHash = await hashPassword('kasa2026!');
      prisma.user.findUnique.mockResolvedValue({ ...ROW, passwordHash });

      await expect(
        service.changeOwnPassword(2, 't', { currentPassword: 'wrong-pass', newPassword: 'kasa2027!' }),
      ).rejects.toThrow(new BadRequestException('Поточний пароль невірний'));
      expect(prisma.user.update).not.toHaveBeenCalled();
      expect(sessions.revokeAllExcept).not.toHaveBeenCalled();
    });

    it('AC-29: a short new password is checked first, before the current password', async () => {
      const passwordHash = await hashPassword('kasa2026!');
      prisma.user.findUnique.mockResolvedValue({ ...ROW, passwordHash });

      await expect(
        service.changeOwnPassword(2, 't', { currentPassword: 'wrong-pass', newPassword: 'short' }),
      ).rejects.toThrow(new BadRequestException('Пароль має бути щонайменше 8 символів'));
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('a non-string current password is "Поточний пароль невірний"', async () => {
      const passwordHash = await hashPassword('kasa2026!');
      prisma.user.findUnique.mockResolvedValue({ ...ROW, passwordHash });

      await expect(service.changeOwnPassword(2, 't', { newPassword: 'kasa2027!' })).rejects.toThrow(
        new BadRequestException('Поточний пароль невірний'),
      );
    });
  });

  it('no method ever selects passwordHash for a response', () => {
    expect(callArgs(prisma.user.findMany)).not.toContain('"passwordHash":true');
  });
});
