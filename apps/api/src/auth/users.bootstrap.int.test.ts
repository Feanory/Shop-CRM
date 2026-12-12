import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { createTestPrisma, truncateAllTables } from '../test/test-database.js';
import { hashPassword, verifyPassword } from './password.js';
import { UsersBootstrap } from './users.bootstrap.js';

describe('UsersBootstrap (PostgreSQL)', () => {
  let prisma: PrismaService;
  let bootstrap: UsersBootstrap;

  beforeAll(async () => {
    prisma = createTestPrisma();
    await prisma.$connect();
    bootstrap = new UsersBootstrap(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await truncateAllTables(prisma);
  });

  it('AC-30: empty DB + valid env creates the owner and the password verifies', async () => {
    await bootstrap.ensureFirstOwner({ OWNER_LOGIN: 'owner', OWNER_PASSWORD: 'secret-pass' });

    const users = await prisma.user.findMany();
    expect(users).toHaveLength(1);
    expect(users[0]).toMatchObject({
      login: 'owner',
      name: 'Власник',
      nameKey: 'власник',
      role: 'OWNER',
      isActive: true,
    });
    expect(await verifyPassword('secret-pass', users[0].passwordHash)).toBe(true);
  });

  it('AC-32: empty DB + invalid env throws and leaves the table empty', async () => {
    await expect(bootstrap.ensureFirstOwner({ OWNER_LOGIN: 'ab', OWNER_PASSWORD: 'secret-pass' })).rejects.toThrow(
      'OWNER_LOGIN and OWNER_PASSWORD (8+ chars) are required to create the first owner',
    );

    expect(await prisma.user.count()).toBe(0);
  });

  it('AC-31: an existing user + other env changes nothing', async () => {
    const passwordHash = await hashPassword('kasa2026!');
    await prisma.user.create({
      data: { login: 'ivan', name: 'Іван', nameKey: 'іван', passwordHash, role: 'SELLER' },
    });

    await bootstrap.ensureFirstOwner({ OWNER_LOGIN: 'owner', OWNER_PASSWORD: 'secret-pass' });

    const users = await prisma.user.findMany();
    expect(users).toHaveLength(1);
    expect(users[0]).toMatchObject({ login: 'ivan', role: 'SELLER', passwordHash });
  });
});
