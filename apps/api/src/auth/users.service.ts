import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { hashPassword, verifyPassword } from './password.js';
import { SessionsService } from './sessions.service.js';
import { nameKey, parseCreateUser, parsePassword, parseUpdateUser } from './user-input.js';

const SUMMARY_SELECT = {
  id: true,
  name: true,
  login: true,
  role: true,
  isActive: true,
  createdAt: true,
} as const;

const MSG_LOGIN_TAKEN = 'Логін уже зайнятий';
const MSG_NAME_TAKEN = "Ім'я вже зайняте";
const MSG_NOT_FOUND = 'Користувача не знайдено';
const MSG_SELF_ACTION = 'Не можна вимкнути, видалити чи понизити себе';
const MSG_SELF_PASSWORD = 'Свій пароль змінюйте через «Змінити пароль»';
const MSG_HAS_HISTORY = 'Користувач має продажі або повернення, вимкніть його замість видалення';
const MSG_WRONG_PASSWORD = 'Поточний пароль невірний';

const errorCode = (error: unknown): string | undefined => {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return String((error as { code: unknown }).code);
  }
  return undefined;
};

const asRecord = (value: unknown): Record<string, unknown> => {
  if (typeof value === 'object' && value !== null) {
    return value as Record<string, unknown>;
  }
  return {};
};

/**
 * Names of the unique fields/index behind a P2002.
 * Prisma reports them as meta.target (array of fields); with the pg driver adapter (Prisma 7)
 * the index name is in meta.driverAdapterError.cause.constraint.index, e.g. "User_login_key".
 */
const uniqueTargets = (error: unknown): string[] => {
  const meta = asRecord(asRecord(error).meta);
  const targets: string[] = [];
  if (Array.isArray(meta.target)) {
    targets.push(...meta.target.map(String));
  }
  const cause = asRecord(asRecord(meta.driverAdapterError).cause);
  const index = asRecord(cause.constraint).index;
  if (typeof index === 'string') {
    targets.push(index);
  }
  return targets;
};

const hasTarget = (targets: string[], field: string): boolean => targets.some((target) => target.includes(field));

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionsService,
  ) {}

  list() {
    return this.prisma.user.findMany({ select: SUMMARY_SELECT, orderBy: { name: 'asc' } });
  }

  async create(body: unknown) {
    const input = parseCreateUser(body);
    const passwordHash = await hashPassword(input.password);
    try {
      return await this.prisma.user.create({
        data: {
          name: input.name,
          nameKey: input.nameKey,
          login: input.login,
          passwordHash,
          role: input.role,
        },
        select: SUMMARY_SELECT,
      });
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async update(actorId: number, id: number, body: unknown) {
    const input = parseUpdateUser(body);
    if (id === actorId && (input.isActive === false || input.role === 'SELLER')) {
      throw new ConflictException(MSG_SELF_ACTION);
    }
    const data: { name?: string; nameKey?: string; role?: 'OWNER' | 'SELLER'; isActive?: boolean } = {};
    if (input.name !== undefined) {
      data.name = input.name;
      data.nameKey = nameKey(input.name);
    }
    if (input.role !== undefined) {
      data.role = input.role;
    }
    if (input.isActive !== undefined) {
      data.isActive = input.isActive;
    }
    let user;
    try {
      user = await this.prisma.user.update({ where: { id }, data, select: SUMMARY_SELECT });
    } catch (error) {
      throw this.mapError(error);
    }
    if (input.isActive === false) {
      await this.sessions.revokeAll(id);
    }
    return user;
  }

  async setPassword(actorId: number, id: number, body: unknown) {
    const record = asRecord(body);
    const password = parsePassword(record.password);
    if (id === actorId) {
      throw new ConflictException(MSG_SELF_PASSWORD);
    }
    const passwordHash = await hashPassword(password);
    try {
      await this.prisma.user.update({ where: { id }, data: { passwordHash }, select: { id: true } });
    } catch (error) {
      throw this.mapError(error);
    }
    await this.sessions.revokeAll(id);
    return { ok: true };
  }

  async remove(actorId: number, id: number) {
    if (id === actorId) {
      throw new ConflictException(MSG_SELF_ACTION);
    }
    const sales = await this.prisma.sale.count({ where: { userId: id } });
    const returns = await this.prisma.saleReturn.count({ where: { userId: id } });
    if (sales + returns > 0) {
      throw new ConflictException(MSG_HAS_HISTORY);
    }
    try {
      await this.prisma.user.delete({ where: { id } });
    } catch (error) {
      if (errorCode(error) === 'P2003') {
        throw new ConflictException(MSG_HAS_HISTORY);
      }
      throw this.mapError(error);
    }
    return { ok: true };
  }

  async changeOwnPassword(userId: number, currentToken: string, body: unknown) {
    const record = asRecord(body);
    const newPassword = parsePassword(record.newPassword);
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
    const current = record.currentPassword;
    if (!user || typeof current !== 'string' || !(await verifyPassword(current, user.passwordHash))) {
      throw new BadRequestException(MSG_WRONG_PASSWORD);
    }
    const passwordHash = await hashPassword(newPassword);
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash }, select: { id: true } });
    await this.sessions.revokeAllExcept(userId, currentToken);
    return { ok: true };
  }

  private mapError(error: unknown): unknown {
    const code = errorCode(error);
    if (code === 'P2025') {
      return new NotFoundException(MSG_NOT_FOUND);
    }
    if (code === 'P2002') {
      const targets = uniqueTargets(error);
      if (hasTarget(targets, 'login')) {
        return new ConflictException(MSG_LOGIN_TAKEN);
      }
      if (hasTarget(targets, 'nameKey')) {
        return new ConflictException(MSG_NAME_TAKEN);
      }
    }
    return error;
  }
}
