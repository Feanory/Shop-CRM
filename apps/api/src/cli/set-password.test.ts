import { beforeEach, describe, expect, it, vi } from 'vitest';
import { verifyPassword } from '../auth/password.js';
import { runSetPassword } from './set-password.js';

describe('runSetPassword', () => {
  const prisma = {
    user: { findUnique: vi.fn(), update: vi.fn() },
    session: { deleteMany: vi.fn() },
    $transaction: vi.fn(),
  };
  const log = vi.fn();
  const run = (argv: string[]) => runSetPassword(prisma as never, argv, log);

  beforeEach(() => {
    vi.resetAllMocks();
    prisma.user.findUnique.mockResolvedValue({ id: 5, login: 'owner', role: 'SELLER', isActive: false });
    prisma.user.update.mockResolvedValue({ id: 5 });
    prisma.session.deleteMany.mockResolvedValue({ count: 2 });
    prisma.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) => fn(prisma));
  });

  it('AC-32a: sets the hashed password, enables the user, deletes sessions, prints and returns 0', async () => {
    const code = await run(['owner', 'vidnova2026']);

    expect(code).toBe(0);
    expect(prisma.user.update).toHaveBeenCalledTimes(1);
    const args = prisma.user.update.mock.calls[0][0];
    expect(args.where).toEqual({ id: 5 });
    expect(args.data.isActive).toBe(true);
    expect(args.data.role).toBeUndefined();
    expect(args.data.passwordHash).not.toContain('vidnova2026');
    expect(await verifyPassword('vidnova2026', args.data.passwordHash)).toBe(true);
    expect(prisma.session.deleteMany).toHaveBeenCalledWith({ where: { userId: 5 } });
    expect(log).toHaveBeenCalledWith('Password set for owner');
  });

  it('normalizes the login like sign-in (trim, lower-case) for lookup and output', async () => {
    const code = await run(['  OWNER ', 'vidnova2026']);

    expect(code).toBe(0);
    expect(prisma.user.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { login: 'owner' } }));
    expect(log).toHaveBeenCalledWith('Password set for owner');
  });

  it('--owner also sets role OWNER (flag may come before the positionals)', async () => {
    const code = await run(['--owner', 'owner', 'vidnova2026']);

    expect(code).toBe(0);
    expect(prisma.user.update.mock.calls[0][0].data).toMatchObject({ role: 'OWNER', isActive: true });
    expect(prisma.user.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { login: 'owner' } }));
  });

  it('AC-32a: unknown login prints "User <login> not found", returns 1, changes nothing', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    const code = await run(['Ghost', 'vidnova2026']);

    expect(code).toBe(1);
    expect(log).toHaveBeenCalledWith('User ghost not found');
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(prisma.session.deleteMany).not.toHaveBeenCalled();
  });

  it('AC-32a: password shorter than 8 prints the message, returns 1, changes nothing', async () => {
    const code = await run(['owner', '1234567']);

    expect(code).toBe(1);
    expect(log).toHaveBeenCalledWith('Password must be at least 8 characters');
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(prisma.session.deleteMany).not.toHaveBeenCalled();
  });

  it('missing login (or password) returns 1 with a usage message and changes nothing', async () => {
    expect(await run([])).toBe(1);
    expect(await run(['owner'])).toBe(1);

    expect(log).toHaveBeenCalledTimes(2);
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(prisma.session.deleteMany).not.toHaveBeenCalled();
  });
});
