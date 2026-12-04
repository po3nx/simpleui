import { defineConfig } from 'vitest/config';
import { TEST_ENV } from '../../vitest.shared.js';

export default defineConfig({
  test: {
    name: '@simpleuijs/pivotgrid',
    environment: 'node',
    include: ['src/**/*.test.ts'],
    env: TEST_ENV,
    coverage: { enabled: false },
  },
});
