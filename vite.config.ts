import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { configDefaults, defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/** Vygeneruje service worker se seznamem souborů, aby appka jela i bez signálu. */
function offlineWorker(): Plugin {
  return {
    name: 'mapa-mysli-offline',
    apply: 'build',
    generateBundle(_options, bundle) {
      const files = Object.keys(bundle)
        .filter((file) => /\.(js|css|woff2)$/.test(file))
        .sort();
      const urls = [
        '/',
        '/theme.js',
        '/icon.svg',
        '/manifest.webmanifest',
        ...files.map((file) => `/${file}`),
      ];
      const template = readFileSync(
        new URL('./src/sw.template.js', import.meta.url),
        'utf8',
      );
      const version = createHash('sha256')
        .update(template)
        .update(urls.join('|'))
        .digest('hex')
        .slice(0, 12);
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: template
          .replace('__VERSION__', version)
          .replace('__URLS__', JSON.stringify(urls)),
      });
    },
  };
}

/** Náhled běží se stejnými hlavičkami jako ostrý web, testy je tím hlídají. */
const productionHeaders = Object.fromEntries(
  (
    JSON.parse(
      readFileSync(new URL('./vercel.json', import.meta.url), 'utf8'),
    ) as { headers: { headers: { key: string; value: string }[] }[] }
  ).headers[0].headers.map(({ key, value }) => [key, value]),
);

export default defineConfig({
  plugins: [react(), tailwindcss(), offlineWorker()],
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    headers: productionHeaders,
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
