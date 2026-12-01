import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import type { CurrentUser } from '@crm/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { DUMMY_HASH, verifyPassword } from './password.js';
import { SessionsService } from './sessions.service.js';
import { normalizeLogin } from './user-input.js';

const isNonEmptyString = (value: unknown): value is string => typeof value === 'string' && value.length > 0;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionsService,
  ) {}

  async login(body: unknown): Promise<{ user: CurrentUser; token: string }> {
    const input = (body ?? {}) as { login?: unknown; password?: unknown };
    if (!isNonEmptyString(input.login) || normalizeLogin(input.login) === '' || !isNonEmptyString(input.password)) {
      throw new BadRequestException('Вкажіть логін і пароль');
    }

    const user = await this.prisma.user.findUnique({ where: { login: normalizeLogin(input.login) } });
    let hash = DUMMY_HASH;
    if (user) {
      hash = user.passwordHash;
    }
    const passwordOk = await verifyPassword(input.password, hash);
    if (!user || !passwordOk || !user.isActive) {
      throw new UnauthorizedException('Невірний логін або пароль');
    }

    const token = await this.sessions.create(user.id);
    return { user: { id: user.id, name: user.name, login: user.login, role: user.role }, token };
  }
}
