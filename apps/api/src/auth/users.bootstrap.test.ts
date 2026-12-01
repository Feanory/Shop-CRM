import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { verifyPassword } from './password.js';
import { UsersBootstrap } from './users.bootstrap.js';

const REQUIRED = 'OWNER_LOGIN and OWNER_PASSWORD (8+ chars) are required to create the first owner';

describe('UsersBootstrap', () => {
  const prisma = { user: { count: vi.fn(), create: vi.fn() } };
  let bootstrap: UsersBootstrap;

  beforeEach(() => {
    vi.resetAllMocks();
    prisma.user.count.mockResolvedValue(0);
    prisma.user.create.mockResolvedValue({ id: 1 });
    bootstrap = new UsersBootstrap(prisma as unknown as PrismaService);
  });

  it('AC-30: with 0 users and valid env creates the enabled owner "Власник" with a hashed password', async () => {
    await bootstrap.ensureFirstOwner({ OWNER_LOGIN: ' Owner ', OWNER_PASSWORD: 'secret-pass' });

    expect(prisma.user.create).toHaveBeenCalledTimes(1);
    const data = prisma.user.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      login: 'owner',
      name: 'Власник',
      nameKey: 'власник',
      role: 'OWNER',
      isActive: true,
    });
    expect(data.passwordHash).not.toContain('secret-pass');
    expect(await verifyPassword('secret-pass', data.passwordHash)).toBe(true);
  });

  it.each([
    ['no OWNER_LOGIN', { OWNER_PASSWORD: 'secret-pass' }],
    ['no OWNER_PASSWORD', { OWNER_LOGIN: 'owner' }],
    ['invalid login', { OWNER_LOGIN: 'admin@shop', OWNER_PASSWORD: 'secret-pass' }],
    ['short password', { OWNER_LOGIN: 'owner', OWNER_PASSWORD: '1234567' }],
    ['empty env', {}],
  ])('AC-32: with 0 users and %s throws the required-variables message and creates nothing', async (_name, env) => {
    await expect(bootstrap.ensureFirstOwner(env)).rejects.toThrow(REQUIRED);

    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('AC-31: with existing users does nothing, even with different or invalid env', async () => {
    prisma.user.count.mockResolvedValue(3);

    await bootstrap.ensureFirstOwner({ OWNER_LOGIN: 'someone-else', OWNER_PASSWORD: 'another-pass' });
    await bootstrap.ensureFirstOwner({});

    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('onApplicationBootstrap runs ensureFirstOwner on process.env', async () => {
    prisma.user.count.mockResolvedValue(1);
    const spy = vi.spyOn(bootstrap, 'ensureFirstOwner');

    await bootstrap.onApplicationBootstrap();

    expect(spy).toHaveBeenCalledWith(process.env);
  });
});
