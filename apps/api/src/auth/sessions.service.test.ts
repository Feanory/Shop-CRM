import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SessionsService, hashToken } from './sessions.service.js';

const sha256Hex = (value: string) => createHash('sha256').update(value).digest('hex');

describe('hashToken', () => {
  it('is the sha256 hex of the token', () => {
    expect(hashToken('abc')).toBe(sha256Hex('abc'));
    expect(hashToken('abc')).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('SessionsService', () => {
  const prisma = {
    $queryRaw: vi.fn(),
    session: { create: vi.fn(), deleteMany: vi.fn() },
  };
  let service: SessionsService;

  beforeEach(() => {
    vi.resetAllMocks();
    prisma.session.create.mockResolvedValue({});
    prisma.session.deleteMany.mockResolvedValue({ count: 0 });
    service = new SessionsService(prisma as never);
  });

  describe('create', () => {
    it('returns a base64url token of 32 random bytes, different every time', async () => {
      const first = await service.create(1);
      const second = await service.create(1);

      expect(first).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(second).not.toBe(first);
    });

    it('stores only the sha256 of the token, never the token itself', async () => {
      const token = await service.create(7);

      expect(prisma.session.create).toHaveBeenCalledTimes(1);
      const data = prisma.session.create.mock.calls[0][0].data;
      expect(data.userId).toBe(7);
      expect(data.tokenHash).toBe(sha256Hex(token));
      expect(JSON.stringify(prisma.session.create.mock.calls)).not.toContain(token);
    });

    it('sets expiresAt about 30 days ahead', async () => {
      const before = Date.now();
      await service.create(1);
      const expiresAt: Date = prisma.session.create.mock.calls[0][0].data.expiresAt;
      const thirtyDays = 30 * 24 * 60 * 60 * 1000;

      expect(expiresAt.getTime()).toBeGreaterThanOrEqual(before + thirtyDays - 1000);
      expect(expiresAt.getTime()).toBeLessThanOrEqual(Date.now() + thirtyDays + 1000);
    });

    it('deletes expired sessions (of any user) when creating one', async () => {
      await service.create(1);

      expect(prisma.session.deleteMany).toHaveBeenCalledTimes(1);
      const where = prisma.session.deleteMany.mock.calls[0][0].where;
      expect(where.expiresAt.lt).toBeInstanceOf(Date);
      expect(where.userId).toBeUndefined();
    });
  });

  describe('resolve', () => {
    const user = { id: 3, name: 'Олена', login: 'olena', role: 'SELLER' };

    it('runs exactly one $queryRaw, parameterised with the token hash, and returns the user', async () => {
      prisma.$queryRaw.mockResolvedValue([user]);

      const result = await service.resolve('my-token');

      expect(result).toEqual(user);
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
      const args = prisma.$queryRaw.mock.calls[0];
      expect(args).toContain(sha256Hex('my-token'));
      expect(args).not.toContain('my-token');
    });

    it('does not touch the Session or User models (single SQL statement)', async () => {
      prisma.$queryRaw.mockResolvedValue([user]);
      await service.resolve('t');

      expect(prisma.session.create).not.toHaveBeenCalled();
      expect(prisma.session.deleteMany).not.toHaveBeenCalled();
    });

    it('returns null when the statement matched no row', async () => {
      prisma.$queryRaw.mockResolvedValue([]);

      expect(await service.resolve('unknown')).toBeNull();
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    });
  });

  describe('revoke', () => {
    it('deletes the session row by token hash', async () => {
      await service.revoke('tok');

      expect(prisma.session.deleteMany).toHaveBeenCalledWith({ where: { tokenHash: sha256Hex('tok') } });
    });
  });

  describe('revokeAll', () => {
    it('deletes every session of the user', async () => {
      await service.revokeAll(5);

      expect(prisma.session.deleteMany).toHaveBeenCalledWith({ where: { userId: 5 } });
    });
  });

  describe('revokeAllExcept', () => {
    it('deletes the user sessions except the one with the given token hash', async () => {
      await service.revokeAllExcept(5, 'keep');

      expect(prisma.session.deleteMany).toHaveBeenCalledWith({
        where: { userId: 5, tokenHash: { not: sha256Hex('keep') } },
      });
    });
  });
});
