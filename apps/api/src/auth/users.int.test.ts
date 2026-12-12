import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service.js';
import { createTestPrisma, truncateAllTables } from '../test/test-database.js';
import { hashPassword, verifyPassword } from './password.js';
import { SessionsService } from './sessions.service.js';
import { UsersService } from './users.service.js';

describe('UsersService (PostgreSQL)', () => {
  let prisma: PrismaService;
  let sessions: SessionsService;
  let service: UsersService;
  let ownerId: number;

  const createRow = async (login: string, name: string, role: 'OWNER' | 'SELLER' = 'SELLER', password = 'kasa2026!') =>
    prisma.user.create({
      data: { login, name, nameKey: name.trim().toLowerCase(), passwordHash: await hashPassword(password), role },
    });

  beforeAll(async () => {
    prisma = createTestPrisma();
    await prisma.$connect();
    sessions = new SessionsService(prisma);
    service = new UsersService(prisma, sessions);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await truncateAllTables(prisma);
    ownerId = (await createRow('owner', 'Власник', 'OWNER')).id;
  });

  const createSale = (userId: number) =>
    prisma.sale.create({ data: { subtotal: '10', total: '10', paymentMethod: 'CASH', userId } });

  it('AC-21: list is ordered by name and has no passwordHash', async () => {
    await createRow('zed', 'Зоя');
    await createRow('ann', 'Анна');

    const list = await service.list();

    expect(list.map((u) => u.name)).toEqual(['Анна', 'Власник', 'Зоя']);
    for (const user of list) {
      expect(Object.keys(user).sort()).toEqual(['createdAt', 'id', 'isActive', 'login', 'name', 'role']);
    }
  });

  it('AC-22: create stores a working password and returns a summary without passwordHash', async () => {
    const created = await service.create({ name: ' Іван ', login: ' IVAN ', password: 'sklad2026', role: 'SELLER' });

    expect(created).toMatchObject({ name: 'Іван', login: 'ivan', role: 'SELLER', isActive: true });
    expect(Object.keys(created).sort()).toEqual(['createdAt', 'id', 'isActive', 'login', 'name', 'role']);
    const row = await prisma.user.findUniqueOrThrow({ where: { id: created.id } });
    expect(row.nameKey).toBe('іван');
    expect(await verifyPassword('sklad2026', row.passwordHash)).toBe(true);
  });

  it('AC-23: a duplicate login in another case is 409 and nothing is created', async () => {
    await createRow('ivan', 'Іван');

    await expect(
      service.create({ name: 'Інший', login: 'IVAN', password: 'sklad2026', role: 'SELLER' }),
    ).rejects.toThrow(new ConflictException('Логін уже зайнятий'));
    expect(await prisma.user.count()).toBe(2);
  });

  it("AC-23a: a duplicate name ' олена ' is 409 on create", async () => {
    await createRow('olena', 'Олена');

    await expect(
      service.create({ name: ' олена ', login: 'other', password: 'sklad2026', role: 'SELLER' }),
    ).rejects.toThrow(new ConflictException("Ім'я вже зайняте"));
    expect(await prisma.user.count()).toBe(2);
  });

  it('AC-23a: renaming onto an existing name is 409 and changes nothing', async () => {
    await createRow('olena', 'Олена');
    const ivan = await createRow('ivan', 'Іван');

    await expect(service.update(ownerId, ivan.id, { name: 'олена ' })).rejects.toThrow(
      new ConflictException("Ім'я вже зайняте"),
    );
    expect((await prisma.user.findUniqueOrThrow({ where: { id: ivan.id } })).name).toBe('Іван');
  });

  it('race: two concurrent creates with the same login give one user and one 409', async () => {
    const make = (name: string) => service.create({ name, login: 'same', password: 'sklad2026', role: 'SELLER' });

    const results = await Promise.allSettled([make('Перший'), make('Другий')]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const failed = results.find((r) => r.status === 'rejected') as PromiseRejectedResult;
    expect(failed.reason).toBeInstanceOf(ConflictException);
    expect(failed.reason.message).toBe('Логін уже зайнятий');
  });

  it('AC-24: invalid input creates nothing', async () => {
    await expect(
      service.create({ name: 'Оля', login: 'ab', password: 'sklad2026', role: 'SELLER' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.create({ name: 'Оля', login: 'olya', password: 'kasa123', role: 'SELLER' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(await prisma.user.count()).toBe(1);
  });

  it('AC-24a: update changes name and role but not login or password; sessions survive', async () => {
    const ivan = await createRow('ivan', 'Іван');
    const token = await sessions.create(ivan.id);

    const updated = await service.update(ownerId, ivan.id, {
      name: 'Іван К.',
      role: 'OWNER',
      login: 'x',
      password: 'y',
    });

    expect(updated).toMatchObject({ name: 'Іван К.', role: 'OWNER', login: 'ivan' });
    const row = await prisma.user.findUniqueOrThrow({ where: { id: ivan.id } });
    expect(row.nameKey).toBe('іван к.');
    expect(await verifyPassword('kasa2026!', row.passwordHash)).toBe(true);
    expect((await sessions.resolve(token))!.role).toBe('OWNER');
  });

  it('AC-24b: demoting another owner keeps his session, which now resolves as SELLER', async () => {
    const maria = await createRow('maria', 'Марія', 'OWNER');
    const token = await sessions.create(maria.id);

    await service.update(ownerId, maria.id, { role: 'SELLER' });

    expect((await sessions.resolve(token))!.role).toBe('SELLER');
  });

  it('AC-25: disabling deletes the sessions; enabling back keeps the old password working', async () => {
    const ivan = await createRow('ivan', 'Іван');
    const token = await sessions.create(ivan.id);

    const disabled = await service.update(ownerId, ivan.id, { isActive: false });

    expect(disabled.isActive).toBe(false);
    expect(await prisma.session.count({ where: { userId: ivan.id } })).toBe(0);
    expect(await sessions.resolve(token)).toBeNull();

    const enabled = await service.update(ownerId, ivan.id, { isActive: true });
    expect(enabled.isActive).toBe(true);
    const row = await prisma.user.findUniqueOrThrow({ where: { id: ivan.id } });
    expect(await verifyPassword('kasa2026!', row.passwordHash)).toBe(true);
  });

  it('AC-26: setPassword replaces the password, kills the target sessions only', async () => {
    const ivan = await createRow('ivan', 'Іван');
    const olena = await createRow('olena', 'Олена');
    await sessions.create(ivan.id);
    await sessions.create(ivan.id);
    const olenaToken = await sessions.create(olena.id);

    const result = await service.setPassword(ownerId, ivan.id, { password: 'nova2026!' });

    expect(result).toEqual({ ok: true });
    const row = await prisma.user.findUniqueOrThrow({ where: { id: ivan.id } });
    expect(await verifyPassword('nova2026!', row.passwordHash)).toBe(true);
    expect(await verifyPassword('kasa2026!', row.passwordHash)).toBe(false);
    expect(await prisma.session.count({ where: { userId: ivan.id } })).toBe(0);
    expect(await sessions.resolve(olenaToken)).not.toBeNull();
  });

  it('AC-26: setPassword on yourself is 409, short password is 400, unknown id is 404', async () => {
    await expect(service.setPassword(ownerId, ownerId, { password: 'nova2026!' })).rejects.toThrow(
      new ConflictException('Свій пароль змінюйте через «Змінити пароль»'),
    );
    const ivan = await createRow('ivan', 'Іван');
    await expect(service.setPassword(ownerId, ivan.id, { password: 'short' })).rejects.toThrow(
      new BadRequestException('Пароль має бути щонайменше 8 символів'),
    );
    await expect(service.setPassword(ownerId, 9999, { password: 'nova2026!' })).rejects.toThrow(
      new NotFoundException('Користувача не знайдено'),
    );
  });

  it('AC-27: removes a user without sales, and its sessions go with it', async () => {
    const test = await createRow('test', 'Тест');
    await sessions.create(test.id);

    expect(await service.remove(ownerId, test.id)).toEqual({ ok: true });

    expect(await prisma.user.findUnique({ where: { id: test.id } })).toBeNull();
    expect(await prisma.session.count()).toBe(0);
  });

  it('AC-27: a user with a sale cannot be removed', async () => {
    const olena = await createRow('olena', 'Олена');
    await createSale(olena.id);

    await expect(service.remove(ownerId, olena.id)).rejects.toThrow(
      new ConflictException('Користувач має продажі або повернення, вимкніть його замість видалення'),
    );
    expect(await prisma.user.findUnique({ where: { id: olena.id } })).not.toBeNull();
  });

  it('AC-27: a user with only a return cannot be removed', async () => {
    const olena = await createRow('olena', 'Олена');
    const sale = await createSale(ownerId);
    await prisma.saleReturn.create({ data: { saleId: sale.id, total: '5', paymentMethod: 'CASH', userId: olena.id } });

    await expect(service.remove(ownerId, olena.id)).rejects.toThrow(
      new ConflictException('Користувач має продажі або повернення, вимкніть його замість видалення'),
    );
    expect(await prisma.user.findUnique({ where: { id: olena.id } })).not.toBeNull();
  });

  it('AC-27: removing an unknown id is 404', async () => {
    await expect(service.remove(ownerId, 9999)).rejects.toThrow(new NotFoundException('Користувача не знайдено'));
  });

  it('AC-28: actions on yourself are refused and change nothing', async () => {
    const token = await sessions.create(ownerId);
    const message = 'Не можна вимкнути, видалити чи понизити себе';

    await expect(service.update(ownerId, ownerId, { isActive: false })).rejects.toThrow(new ConflictException(message));
    await expect(service.update(ownerId, ownerId, { role: 'SELLER' })).rejects.toThrow(new ConflictException(message));
    await expect(service.remove(ownerId, ownerId)).rejects.toThrow(new ConflictException(message));

    const row = await prisma.user.findUniqueOrThrow({ where: { id: ownerId } });
    expect(row).toMatchObject({ isActive: true, role: 'OWNER' });
    expect(await sessions.resolve(token)).not.toBeNull();
  });

  it('AC-28: another owner can be disabled, demoted and removed; renaming yourself is allowed', async () => {
    const maria = await createRow('maria', 'Марія', 'OWNER');

    expect((await service.update(ownerId, maria.id, { role: 'SELLER' })).role).toBe('SELLER');
    expect((await service.update(ownerId, maria.id, { isActive: false })).isActive).toBe(false);
    expect(await service.remove(ownerId, maria.id)).toEqual({ ok: true });

    expect((await service.update(ownerId, ownerId, { name: 'Головний' })).name).toBe('Головний');
  });

  it('update of an unknown id is 404', async () => {
    await expect(service.update(ownerId, 9999, { name: 'Хтось' })).rejects.toThrow(
      new NotFoundException('Користувача не знайдено'),
    );
  });

  it('AC-29: changeOwnPassword keeps the current session, drops the others, new password works', async () => {
    const ivan = await createRow('ivan', 'Іван');
    const current = await sessions.create(ivan.id);
    const other = await sessions.create(ivan.id);

    const result = await service.changeOwnPassword(ivan.id, current, {
      currentPassword: 'kasa2026!',
      newPassword: 'kasa2027!',
    });

    expect(result).toEqual({ ok: true });
    expect(await sessions.resolve(current)).not.toBeNull();
    expect(await sessions.resolve(other)).toBeNull();
    const row = await prisma.user.findUniqueOrThrow({ where: { id: ivan.id } });
    expect(await verifyPassword('kasa2027!', row.passwordHash)).toBe(true);
    expect(await verifyPassword('kasa2026!', row.passwordHash)).toBe(false);
  });

  it('AC-29: a wrong current password is 400 and changes nothing', async () => {
    const ivan = await createRow('ivan', 'Іван');
    const current = await sessions.create(ivan.id);
    const other = await sessions.create(ivan.id);

    await expect(
      service.changeOwnPassword(ivan.id, current, { currentPassword: 'nope-nope', newPassword: 'kasa2027!' }),
    ).rejects.toThrow(new BadRequestException('Поточний пароль невірний'));

    const row = await prisma.user.findUniqueOrThrow({ where: { id: ivan.id } });
    expect(await verifyPassword('kasa2026!', row.passwordHash)).toBe(true);
    expect(await sessions.resolve(other)).not.toBeNull();
  });

  it('AC-29: a short new password is 400 "Пароль має бути щонайменше 8 символів"', async () => {
    const ivan = await createRow('ivan', 'Іван');
    const current = await sessions.create(ivan.id);

    await expect(
      service.changeOwnPassword(ivan.id, current, { currentPassword: 'kasa2026!', newPassword: 'short' }),
    ).rejects.toThrow(new BadRequestException('Пароль має бути щонайменше 8 символів'));
  });
});
