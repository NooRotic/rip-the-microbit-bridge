import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['__tests__/**/*.hardware.test.ts'],
    testTimeout: 30000,
  },
});
