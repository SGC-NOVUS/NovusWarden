import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  resolve: {
    alias: {
      '@admin': resolve(import.meta.dirname, 'admin/src'),
      '@vault': resolve(import.meta.dirname, 'vault/src'),
      '@shared': resolve(import.meta.dirname, 'shared'),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
