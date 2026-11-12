import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

// The .env file lives in the repo root.
config({ path: '../../.env', quiet: true });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Not required for `prisma generate`, so a missing value is fine there.
  datasource: { url: process.env.DATABASE_URL },
});
