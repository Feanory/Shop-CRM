import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DUMMY_HASH, verifyPassword } from './password.js';
import { AuthService } from './auth.service.js';

vi.mock('./password.js', async (importOriginal) => {
  const original = await importOriginal<typeof import('./password.js')>();
  return { ...original, verifyPassword: vi.fn() };
});

const USER_ROW = {
  id: 2,
  name: 'Олена',
  login: 'olena',
  role: 'SELLER',
  isActive: true,
  passwordHash: 'real-hash',
};

describe('AuthService.login', () => {
  const prisma = { user: { findUnique: vi.fn() } };
  const sessions = { create: vi.fn() };
  const verify = vi.mocked(verifyPassword);
  let service: AuthService;

  const expectUnauthorized = async (body: unknown) => {
    const error = await service.login(body).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UnauthorizedException);
    expect((error as UnauthorizedException).message).toBe('Невірний логін або пароль');
  };

  beforeEach(() => {
    vi.resetAllMocks();
    prisma.user.findUnique.mockResolvedValue(USER_ROW);
    sessions.create.mockResolvedValue('tok-123');
    verify.mockResolvedValue(true);
    service = new AuthService(prisma as never, sessions as never);
  });

  it('AC-1: returns the current user and a new session token, without passwordHash', async () => {
    const result = await service.login({ login: 'olena', password: 'kasa2026!' });

    expect(result.token).toBe('tok-123');
    expect(result.user).toEqual({ id: 2, name: 'Олена', login: 'olena', role: 'SELLER' });
    expect(JSON.stringify(result)).not.toContain('passwordHash');
    expect(JSON.stringify(result)).not.toContain('real-hash');
    expect(sessions.create).toHaveBeenCalledWith(2);
    expect(verify).toHaveBeenCalledTimes(1);
    expect(verify).toHaveBeenCalledWith('kasa2026!', 'real-hash');
  });

  it('AC-3: trims and lower-cases the login before the lookup', async () => {
    await service.login({ login: '  Olena ', password: 'kasa2026!' });

    expect(JSON.stringify(prisma.user.findUnique.mock.calls)).toContain('"olena"');
    expect(JSON.stringify(prisma.user.findUnique.mock.calls)).not.toContain('Olena');
  });

  it('AC-2: unknown login gives 401 and still verifies once against DUMMY_HASH', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expectUnauthorized({ login: 'nobody', password: 'whatever1' });

    expect(verify).toHaveBeenCalledTimes(1);
    expect(verify).toHaveBeenCalledWith('whatever1', DUMMY_HASH);
    expect(sessions.create).not.toHaveBeenCalled();
  });

  it('AC-2: wrong password gives 401 after exactly one verification', async () => {
    verify.mockResolvedValue(false);

    await expectUnauthorized({ login: 'olena', password: 'wrong-pass' });

    expect(verify).toHaveBeenCalledTimes(1);
    expect(verify).toHaveBeenCalledWith('wrong-pass', 'real-hash');
    expect(sessions.create).not.toHaveBeenCalled();
  });

  it('AC-2: disabled user with the right password gets the same 401, verified once with the real hash', async () => {
    prisma.user.findUnique.mockResolvedValue({ ...USER_ROW, isActive: false });

    await expectUnauthorized({ login: 'olena', password: 'kasa2026!' });

    expect(verify).toHaveBeenCalledTimes(1);
    expect(verify).toHaveBeenCalledWith('kasa2026!', 'real-hash');
    expect(sessions.create).not.toHaveBeenCalled();
  });

  it.each([
    ['missing body', undefined],
    ['null body', null],
    ['login not a string', { login: 5, password: 'x' }],
    ['password not a string', { login: 'olena', password: 5 }],
    ['empty login', { login: '', password: 'x' }],
    ['blank login', { login: '   ', password: 'x' }],
    ['empty password', { login: 'olena', password: '' }],
    ['missing password', { login: 'olena' }],
  ])('400: %s gives 400 and does no lookup or hashing', async (_name, body) => {
    const error = await service.login(body).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(BadRequestException);
    expect((error as BadRequestException).message).toBe('Вкажіть логін і пароль');
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
    expect(verify).not.toHaveBeenCalled();
    expect(sessions.create).not.toHaveBeenCalled();
  });
});
