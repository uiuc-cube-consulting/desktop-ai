import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  define: { 'import.meta.env.PACKAGE_VERSION': JSON.stringify('0.1.0') },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    // Component tests (*.test.tsx) opt into jsdom with a `@vitest-environment jsdom` comment.
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.mjs'],
    // Tests must never touch the network. See src/test/setup.ts.
    setupFiles: ['src/test/setup.ts'],
  },
});
