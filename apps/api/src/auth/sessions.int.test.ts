import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { createTestPrisma, truncateAllTables } from '../test/test-database.js';
import { SessionsService, hashToken } from './sessions.service.js';

describe('SessionsService (PostgreSQL)', () => {
  let prisma: PrismaService;
  let service: SessionsService;

  const day = 24 * 60 * 60 * 1000;

  const createUser = (overrides: Record<string, unknown> = {}) =>
    prisma.user.create({
      data: {
        login: 'olena',
        name: 'Олена',
        nameKey: 'олена',
        passwordHash: 'scrypt$32768$8$1$salt$hash',
        role: 'SELLER',
        ...overrides,
      },
    });

  const sessionOf = (token: string) => prisma.session.findUnique({ where: { tokenHash: hashToken(token) } });

  beforeAll(async () => {
    prisma = createTestPrisma();
    await prisma.$connect();
    service = new SessionsService(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await truncateAllTables(prisma);
  });

  it('create stores only the hash, about 30 days ahead', async () => {
    const user = await createUser();
    const token = await service.create(user.id);

    const rows = await prisma.session.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0].tokenHash).toBe(hashToken(token));
    expect(rows[0].tokenHash).not.toBe(token);
    expect(rows[0].userId).toBe(user.id);
    expect(Math.abs(rows[0].expiresAt.getTime() - (Date.now() + 30 * day))).toBeLessThan(60_000);
  });

  it('AC-4: resolve returns the current user and slides expiresAt to 30 days from now', async () => {
    const user = await createUser();
    const token = await service.create(user.id);
    await prisma.session.update({
      where: { tokenHash: hashToken(token) },
      data: { expiresAt: new Date(Date.now() + day) },
    });

    const resolved = await service.resolve(token);

    expect(resolved).toEqual({ id: user.id, name: 'Олена', login: 'olena', role: 'SELLER' });
    const row = await sessionOf(token);
    expect(Math.abs(row!.expiresAt.getTime() - (Date.now() + 30 * day))).toBeLessThan(60_000);
  });

  it('resolve returns null for an unknown token', async () => {
    await createUser();
    expect(await service.resolve('not-a-real-token')).toBeNull();
  });

  it('resolve returns null for an expired session and does not extend it', async () => {
    const user = await createUser();
    const token = await service.create(user.id);
    const past = new Date(Date.now() - 1000);
    await prisma.session.update({ where: { tokenHash: hashToken(token) }, data: { expiresAt: past } });

    expect(await service.resolve(token)).toBeNull();
    expect((await sessionOf(token))!.expiresAt.getTime()).toBe(past.getTime());
  });

  it('resolve returns null for a disabled user', async () => {
    const user = await createUser();
    const token = await service.create(user.id);
    await prisma.user.update({ where: { id: user.id }, data: { isActive: false } });

    expect(await service.resolve(token)).toBeNull();
  });

  it('AC-24b: after User.role changes the same token resolves the new role', async () => {
    const user = await createUser({ role: 'SELLER' });
    const token = await service.create(user.id);
    expect((await service.resolve(token))!.role).toBe('SELLER');

    await prisma.user.update({ where: { id: user.id }, data: { role: 'OWNER' } });

    expect((await service.resolve(token))!.role).toBe('OWNER');
  });

  it('revoke removes only that session', async () => {
    const user = await createUser();
    const first = await service.create(user.id);
    const second = await service.create(user.id);

    await service.revoke(first);

    expect(await service.resolve(first)).toBeNull();
    expect(await service.resolve(second)).not.toBeNull();
  });

  it('revokeAll removes every session of the user and leaves other users alone', async () => {
    const user = await createUser();
    const other = await createUser({ login: 'ivan', name: 'Іван', nameKey: 'іван' });
    const a = await service.create(user.id);
    const b = await service.create(user.id);
    const c = await service.create(other.id);

    await service.revokeAll(user.id);

    expect(await service.resolve(a)).toBeNull();
    expect(await service.resolve(b)).toBeNull();
    expect(await service.resolve(c)).not.toBeNull();
  });

  it('revokeAllExcept leaves only the given session of that user', async () => {
    const user = await createUser();
    const other = await createUser({ login: 'ivan', name: 'Іван', nameKey: 'іван' });
    const keep = await service.create(user.id);
    await service.create(user.id);
    await service.create(user.id);
    const otherToken = await service.create(other.id);

    await service.revokeAllExcept(user.id, keep);

    const rows = await prisma.session.findMany({ where: { userId: user.id } });
    expect(rows).toHaveLength(1);
    expect(rows[0].tokenHash).toBe(hashToken(keep));
    expect(await service.resolve(otherToken)).not.toBeNull();
  });

  it('create deletes expired sessions of everyone but keeps live ones', async () => {
    const user = await createUser();
    const other = await createUser({ login: 'ivan', name: 'Іван', nameKey: 'іван' });
    const stale = await service.create(other.id);
    const live = await service.create(user.id);
    await prisma.session.update({
      where: { tokenHash: hashToken(stale) },
      data: { expiresAt: new Date(Date.now() - day) },
    });

    await service.create(user.id);

    expect(await sessionOf(stale)).toBeNull();
    expect(await sessionOf(live)).not.toBeNull();
  });
});
