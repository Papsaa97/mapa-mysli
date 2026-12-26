import { configDefaults, defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
  },
  test: {
    environment: 'happy-dom',
    include: ['tests/unit/**/*.test.ts', 'tests/ui/**/*.test.tsx'],
    exclude: [
      ...configDefaults.exclude,
      'tests/e2e/**',
      'playwright-report/**',
      'test-results/**',
      '.agents/**',
      '.gemini/**',
      '.android/**',
      '.gradle/**',
      '.cache/**',
      '.config/**',
      '.local/**',
      '.npm/**',
    ],
    passWithNoTests: true,
  },
});
