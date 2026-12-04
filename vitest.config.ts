import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    globalSetup: ['tests/global-setup.ts'],
    env: {
      DATABASE_URL: 'file:./test.db',
      AUTH_SECRET: 'test-secret-test-secret-test-secret-123456',
    },
    fileParallelism: false,
  },
});
