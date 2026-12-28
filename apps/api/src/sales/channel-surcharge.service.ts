import { Injectable } from '@nestjs/common';
import type { ChannelSurcharge, SalesChannel } from '@crm/shared';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** Used until somebody saves another percent. */
const DEFAULT_HOROSHOP_PERCENT = 10;

/** The surcharge of Horoshop prices over the base price. Instagram sells at the base price. */
@Injectable()
export class ChannelSurchargeService {
  constructor(private readonly prisma: PrismaService) {}

  async get(): Promise<ChannelSurcharge> {
    const percent = await this.percentFor('HOROSHOP');
    return { percent: percent.toFixed(2) };
  }

  async set(percent: number): Promise<ChannelSurcharge> {
    const saved = await this.prisma.channelSurcharge.upsert({
      where: { channel: 'HOROSHOP' },
      update: { percent },
      create: { channel: 'HOROSHOP', percent },
    });
    return { percent: saved.percent.toFixed(2) };
  }

  /** Pass the transaction client to read the percent together with the prices of a sale. */
  async percentFor(channel: SalesChannel, db: Prisma.TransactionClient = this.prisma): Promise<Prisma.Decimal> {
    if (channel === 'INSTAGRAM') {
      return new Prisma.Decimal(0);
    }
    const saved = await db.channelSurcharge.findUnique({ where: { channel } });
    return saved ? saved.percent : new Prisma.Decimal(DEFAULT_HOROSHOP_PERCENT);
  }
}
