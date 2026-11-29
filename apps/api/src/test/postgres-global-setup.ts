import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}

const API_DIR = fileURLToPath(new URL('../..', import.meta.url));

let container: StartedPostgreSqlContainer | undefined;

/** Starts PostgreSQL 16, applies all migrations and hands the URL to the tests via `inject('databaseUrl')`. */
export const setup = async (project: TestProject) => {
  container = await new PostgreSqlContainer('postgres:16-alpine').start();
  const databaseUrl = container.getConnectionUri();

  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    cwd: API_DIR,
    // prisma.config.ts loads the root .env, but dotenv never overrides a variable that is already set.
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: 'inherit',
  });

  project.provide('databaseUrl', databaseUrl);
};

export const teardown = async () => {
  await container?.stop();
};
