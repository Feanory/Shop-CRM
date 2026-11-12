import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    // main.ts loads this in the app; decorators from class-transformer need it.
    setupFiles: ['reflect-metadata'],
  },
});
