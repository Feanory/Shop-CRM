import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    // Integration tests need Docker; they run with `npm run test:int` (vitest.int.config.ts).
    exclude: ['src/**/*.int.test.ts', 'node_modules/**'],
    // main.ts loads this in the app; decorators from class-transformer need it.
    setupFiles: ['reflect-metadata'],
  },
});
