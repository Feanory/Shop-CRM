import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { createTestPrisma, truncateAllTables } from '../test/test-database.js';

describe('auth schema (PostgreSQL)', () => {
  let prisma: PrismaService;

  const userData = (overrides: Record<string, unknown> = {}) => ({
    login: 'olena',
    name: 'Олена',
    nameKey: 'олена',
    passwordHash: 'scrypt$32768$8$1$salt$hash',
    role: 'SELLER' as const,
    ...overrides,
  });

  const hash = (char: string) => char.repeat(64);

  const inOneDay = () => new Date(Date.now() + 24 * 60 * 60 * 1000);

  beforeAll(async () => {
    prisma = createTestPrisma();
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await truncateAllTables(prisma);
  });

  it('applies all migrations: User and Session tables and the userId columns exist', async () => {
    const tables = await prisma.$queryRaw<{ tablename: string }[]>`
      SELECT tablename FROM pg_tables WHERE schemaname = 'public'
    `;
    const names = tables.map((row) => row.tablename);
    expect(names).toContain('User');
    expect(names).toContain('Session');

    const columns = await prisma.$queryRaw<{ table_name: string; column_name: string; is_nullable: string }[]>`
      SELECT table_name, column_name, is_nullable FROM information_schema.columns
      WHERE table_schema = 'public' AND column_name = 'userId' AND table_name IN ('Sale', 'SaleReturn')
    `;
    expect(columns).toHaveLength(2);
    expect(columns.every((column) => column.is_nullable === 'YES')).toBe(true);
  });

  it('creates a user with isActive = true by default and a createdAt', async () => {
    const user = await prisma.user.create({ data: userData() });

    expect(user.isActive).toBe(true);
    expect(user.role).toBe('SELLER');
    expect(user.createdAt).toBeInstanceOf(Date);
  });

  it('AC-23a: rejects two users with the same login (unique)', async () => {
    await prisma.user.create({ data: userData() });

    await expect(
      prisma.user.create({ data: userData({ name: 'Інша', nameKey: 'інша' }) }),
    ).rejects.toMatchObject({ code: 'P2002' });
    expect(await prisma.user.count()).toBe(1);
  });

  it('AC-23a: rejects two users with the same nameKey (unique)', async () => {
    await prisma.user.create({ data: userData() });

    await expect(
      prisma.user.create({ data: userData({ login: 'olena2' }) }),
    ).rejects.toMatchObject({ code: 'P2002' });
    expect(await prisma.user.count()).toBe(1);
  });

  it('rejects two sessions with the same tokenHash (unique)', async () => {
    const user = await prisma.user.create({ data: userData() });
    await prisma.session.create({ data: { tokenHash: hash('a'), userId: user.id, expiresAt: inOneDay() } });

    await expect(
      prisma.session.create({ data: { tokenHash: hash('a'), userId: user.id, expiresAt: inOneDay() } }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('cascades: deleting a user deletes their sessions only', async () => {
    const olena = await prisma.user.create({ data: userData() });
    const other = await prisma.user.create({ data: userData({ login: 'ivan', name: 'Іван', nameKey: 'іван' }) });
    await prisma.session.create({ data: { tokenHash: hash('a'), userId: olena.id, expiresAt: inOneDay() } });
    await prisma.session.create({ data: { tokenHash: hash('b'), userId: olena.id, expiresAt: inOneDay() } });
    await prisma.session.create({ data: { tokenHash: hash('c'), userId: other.id, expiresAt: inOneDay() } });

    await prisma.user.delete({ where: { id: olena.id } });

    const left = await prisma.session.findMany();
    expect(left).toHaveLength(1);
    expect(left[0].userId).toBe(other.id);
  });

  it('AC-27: rejects deleting a user who has a Sale (FK restrict)', async () => {
    const user = await prisma.user.create({ data: userData() });
    await prisma.sale.create({
      data: { subtotal: '50.00', total: '50.00', paymentMethod: 'CARD', userId: user.id },
    });

    await expect(prisma.user.delete({ where: { id: user.id } })).rejects.toThrow(/foreign key|violat|constraint/i);
    expect(await prisma.user.count()).toBe(1);
  });

  it('AC-27: rejects deleting a user who has a SaleReturn (FK restrict)', async () => {
    const user = await prisma.user.create({ data: userData() });
    const sale = await prisma.sale.create({
      data: { subtotal: '50.00', total: '50.00', paymentMethod: 'CARD' },
    });
    await prisma.saleReturn.create({
      data: { saleId: sale.id, total: '50.00', paymentMethod: 'CARD', userId: user.id },
    });

    await expect(prisma.user.delete({ where: { id: user.id } })).rejects.toThrow(/foreign key|violat|constraint/i);
    expect(await prisma.user.count()).toBe(1);
  });

  it('keeps existing-style sales and returns without a user (userId NULL)', async () => {
    const sale = await prisma.sale.create({
      data: { subtotal: '50.00', total: '50.00', paymentMethod: 'CARD' },
    });
    const saleReturn = await prisma.saleReturn.create({
      data: { saleId: sale.id, total: '50.00', paymentMethod: 'CARD' },
    });

    expect(sale.userId).toBeNull();
    expect(saleReturn.userId).toBeNull();
  });
});
