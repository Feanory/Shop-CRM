import babel from '@rolldown/plugin-babel';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
  server: {
    port: 5173,
    // Listen on all interfaces so phones/laptops on the same Wi-Fi can open http://<this-pc-ip>:5173.
    // The API stays on localhost: the browser only talks to Vite, which proxies /api.
    host: true,
    proxy: { '/api': process.env.VITE_API_PROXY_TARGET ?? 'http://localhost:3000' },
  },
  test: {
    env: { TZ: 'Europe/Kyiv' },
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test/setup.ts'],
  },
});
