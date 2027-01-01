import { defineConfig, devices } from '@playwright/test';

const isCi = process.env['CI'] !== undefined;

/** End-to-end tests of the running app: `leo serve`, the built web UI and a browser. */
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: isCi,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    trace: 'retain-on-failure',
    // Axe would read a screen half faded in, and report its contrast.
    contextOptions: { reducedMotion: 'reduce' },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
});
