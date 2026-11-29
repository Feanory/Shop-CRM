import { defineConfig } from 'vitest/config';

/** Integration tests: real PostgreSQL in a Testcontainers container. Needs Docker. */
export default defineConfig({
  test: {
    include: ['src/**/*.int.test.ts'],
    setupFiles: ['reflect-metadata'],
    globalSetup: ['src/test/postgres-global-setup.ts'],
    // All files share one database, and each test truncates it: run files one at a time.
    fileParallelism: false,
    // Pulling the image and starting the container can take a while on the first run.
    hookTimeout: 120_000,
    testTimeout: 30_000,
  },
});
