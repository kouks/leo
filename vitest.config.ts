import { configDefaults, defineConfig } from 'vitest/config';

/** `pnpm test:docker` runs these. */
const NEEDS_DOCKER = '**/*.docker.test.ts';

/** One project per package, plus tools. `@/…` resolves per package. */
const project = (name: string, root: string) => ({
  resolve: { tsconfigPaths: true },
  test: {
    name,
    root,
    include: ['**/src/**/*.test.ts'],
    exclude: [...configDefaults.exclude, NEEDS_DOCKER],
  },
});

/**
 * The first lint in each ESLint config test loads the whole config and its plugins, which can take
 * more than Vitest's 5 s on CI.
 */
const TOOLS = {
  test: { name: 'tools', root: 'tools', include: ['**/*.test.ts'], testTimeout: 30_000 },
};

/** The web's tests run in a DOM, through its Vite config: React and vanilla-extract. */
const WEB = {
  extends: './packages/web/vite.config.ts',
  test: {
    name: 'web',
    root: 'packages/web',
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
  },
};

export default defineConfig({
  test: {
    projects: [
      project('core', 'packages/core'),
      project('runner', 'packages/runner'),
      project('integrations', 'packages/integrations'),
      project('server', 'packages/server'),
      WEB,
      TOOLS,
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      // Matched against each project's root, not the repository's.
      include: ['**/src/**/*.{ts,tsx}'],
      exclude: ['**/*.test.{ts,tsx}', '**/*.stories.tsx'],
      thresholds: {
        'packages/core/src/**': { branches: 90, functions: 90, lines: 90, statements: 90 },
      },
    },
  },
});
