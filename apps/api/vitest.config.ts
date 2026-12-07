import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    exclude: process.env.RUN_DB_TESTS === 'true' ? [] : ['tests/db-integration.mysql.test.ts'],
    testTimeout: 15000,
  },
});
