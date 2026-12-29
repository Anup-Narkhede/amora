import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  resolve: { alias: { '@': fileURLToPath(new URL('../apps/web', import.meta.url)) } },
  test: { include: ['unit/**/*.test.ts'], environment: 'node', env: { TZ: 'Asia/Kolkata' } },
});
