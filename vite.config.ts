import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv } from 'vite';
import pkg from './package.json' with { type: 'json' };

const host = process.env.TAURI_DEV_HOST;

/** Hosted builds (`--mode staging` / `--mode prod`) must point at a hosted project. See SETUP.md. */
const HOSTED_MODES: Record<string, string> = { staging: 'staging', prod: 'production' };

function checkHostedEnv(mode: string) {
  const appEnv = HOSTED_MODES[mode];
  if (!appEnv) return {};
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const missing = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY', 'VITE_GOOGLE_CLIENT_ID'].filter(
    (k) => !env[k],
  );
  if (missing.length) throw new Error(`.env.${mode} is missing ${missing.join(', ')}`);
  if (/127\.0\.0\.1|localhost/.test(env.VITE_SUPABASE_URL!)) {
    throw new Error(`.env.${mode}: VITE_SUPABASE_URL points at a local Supabase`);
  }
  // .env.local is loaded in every mode; don't let its local-only values leak into this build.
  return {
    'import.meta.env.VITE_APP_ENV': JSON.stringify(appEnv),
    'import.meta.env.VITE_ENABLE_DEV_LOGIN': JSON.stringify('false'),
  };
}

// https://v2.tauri.app/start/frontend/vite/
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  define: {
    'import.meta.env.PACKAGE_VERSION': JSON.stringify(pkg.version),
    ...checkHostedEnv(mode),
  },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host ? { protocol: 'ws', host, port: 1421 } : undefined,
    watch: { ignored: ['**/src-tauri/**'] },
  },
  envPrefix: ['VITE_', 'TAURI_ENV_'],
  build: {
    target: process.env.TAURI_ENV_PLATFORM === 'windows' ? 'chrome105' : 'safari15',
    minify: !process.env.TAURI_ENV_DEBUG,
    sourcemap: !!process.env.TAURI_ENV_DEBUG,
    // Desktop app loaded from disk: one bundle is fine.
    chunkSizeWarningLimit: 2000,
  },
}));
