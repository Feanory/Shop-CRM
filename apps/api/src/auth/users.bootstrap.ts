import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { hashPassword } from './password.js';
import { firstOwnerFromEnv } from './startup-config.js';
import { nameKey } from './user-input.js';

const OWNER_NAME = 'Власник';
const MSG_REQUIRED = 'OWNER_LOGIN and OWNER_PASSWORD (8+ chars) are required to create the first owner';

@Injectable()
export class UsersBootstrap implements OnApplicationBootstrap {
  private readonly logger = new Logger(UsersBootstrap.name);

  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.ensureFirstOwner(process.env);
  }

  async ensureFirstOwner(env: Record<string, string | undefined>): Promise<void> {
    const count = await this.prisma.user.count();
    if (count > 0) {
      return;
    }
    const owner = firstOwnerFromEnv(env);
    if (owner === null) {
      this.logger.error(MSG_REQUIRED);
      throw new Error(MSG_REQUIRED);
    }
    await this.prisma.user.create({
      data: {
        login: owner.login,
        name: OWNER_NAME,
        nameKey: nameKey(OWNER_NAME),
        passwordHash: await hashPassword(owner.password),
        role: 'OWNER',
        isActive: true,
      },
    });
  }
}
