import { defineConfig, devices } from '@playwright/test';

// Browser tests for layout rules that unit tests can't see (e2e/). They run against the dev
// server's UI gallery with fake data: no Supabase, Ollama or network needed.
// WebKit is what the macOS app renders with; Chromium stands in for WebView2 on Windows.
const PORT = 4310;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1280, height: 800 },
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'], viewport: { width: 1280, height: 800 } },
    },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: {
    // Its own port, so it never reuses a dev server from another checkout.
    command: `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/dev/ui`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
