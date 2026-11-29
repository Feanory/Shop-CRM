import type { ConfigService } from '@nestjs/config';
import { inject } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';

/**
 * A real PrismaService connected to the integration-test container.
 * Uses a stub config instead of ConfigService: ConfigService prefers process.env, and a DATABASE_URL
 * from the shell must never point these tests (which truncate tables) at a real database.
 */
export const createTestPrisma = () => {
  const databaseUrl = inject('databaseUrl');
  const config = { getOrThrow: () => databaseUrl } as unknown as ConfigService;
  return new PrismaService(config);
};

/** Empties every table (except Prisma's migration history) and resets the id sequences. */
export const truncateAllTables = async (prisma: PrismaService) => {
  const rows = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
  `;
  if (rows.length === 0) {
    return;
  }
  const tables = rows.map((row) => `"public"."${row.tablename}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${tables} RESTART IDENTITY CASCADE`);
};
