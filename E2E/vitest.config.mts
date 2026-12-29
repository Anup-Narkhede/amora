import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { testEnv } from './env.ts';

const alias = { '@': fileURLToPath(new URL('../apps/web', import.meta.url)) };

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  test: {
    projects: [
      { resolve: { alias }, test: { name: 'unit', include: ['unit/**/*.test.ts'], env: { TZ: 'Asia/Kolkata' } } },
      {
        resolve: { alias },
        // UTC on purpose: dates must come out in Indian time wherever the server runs.
        test: { name: 'api', include: ['api/**/*.test.ts'], testTimeout: 20_000, env: { TZ: 'UTC', ...testEnv() } },
      },
    ],
  },
});
