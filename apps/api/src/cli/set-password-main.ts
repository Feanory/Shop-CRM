/**
 * Sets a user's password (and enables the user). Add --owner to also make them OWNER.
 * Usage: npm run user:set-password -w api -- <login> <new-password> [--owner]
 */
import { PrismaPg } from '@prisma/adapter-pg';
import { config } from 'dotenv';
import { PrismaClient } from '../generated/prisma/client.js';
import { runSetPassword } from './set-password.js';

// The .env file lives in the repo root; npm runs workspace scripts from apps/api.
config({ path: '../../.env', quiet: true });

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('DATABASE_URL is not set');
  process.exit(1);
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
try {
  process.exitCode = await runSetPassword(prisma, process.argv.slice(2), console.log);
} finally {
  await prisma.$disconnect();
}
