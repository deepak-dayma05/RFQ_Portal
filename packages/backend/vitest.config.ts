import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
  },
  resolve: {
    alias: {
      '@rfq-portal/shared': '../shared/src/index.ts',
    },
  },
});
