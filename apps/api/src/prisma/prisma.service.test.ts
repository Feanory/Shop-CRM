import { ConfigService } from '@nestjs/config';
import { describe, expect, it } from 'vitest';
import { PrismaService } from './prisma.service.js';

describe('PrismaService', () => {
  it('fails fast when DATABASE_URL is missing', () => {
    const config = new ConfigService({});

    expect(() => new PrismaService(config)).toThrow('DATABASE_URL');
  });

  it('creates a client when DATABASE_URL is set (does not connect yet)', () => {
    const config = new ConfigService({ DATABASE_URL: 'postgresql://user:pass@localhost:5432/db' });

    const prisma = new PrismaService(config);

    expect(prisma.product).toBeDefined();
  });
});
