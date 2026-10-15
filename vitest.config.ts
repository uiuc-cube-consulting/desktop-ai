import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  define: { 'import.meta.env.PACKAGE_VERSION': JSON.stringify('0.1.0') },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'scripts/**/*.test.mjs'],
    // Tests must never touch the network. See src/test/setup.ts.
    setupFiles: ['src/test/setup.ts'],
  },
});
