import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { CurrentUser } from '@crm/shared';
import { PrismaService } from '../prisma/prisma.service.js';

const SESSION_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;


export const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

@Injectable()
export class SessionsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Creates a session and returns the raw token (only its hash is stored). */
  async create(userId: number): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    const now = Date.now();
    await this.prisma.session.deleteMany({ where: { expiresAt: { lt: new Date(now) } } });
    await this.prisma.session.create({
      data: { tokenHash: hashToken(token), userId, expiresAt: new Date(now + SESSION_DAYS * DAY_MS) },
    });
    return token;
  }

  /** One statement: checks the session, slides its expiry, returns the current user. */
  async resolve(token: string): Promise<CurrentUser | null> {
    const tokenHash = hashToken(token);
    const rows = await this.prisma.$queryRaw<CurrentUser[]>`
      UPDATE "Session" s SET "expiresAt" = now() + interval '30 days'
      FROM "User" u
      WHERE s."tokenHash" = ${tokenHash} AND s."expiresAt" > now() AND u.id = s."userId" AND u."isActive"
      RETURNING u.id, u.name, u.login, u.role`;
    return rows[0] ?? null;
  }

  async revoke(token: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }

  async revokeAll(userId: number): Promise<void> {
    await this.prisma.session.deleteMany({ where: { userId } });
  }

  async revokeAllExcept(userId: number, keepToken: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { userId, tokenHash: { not: hashToken(keepToken) } } });
  }
}
