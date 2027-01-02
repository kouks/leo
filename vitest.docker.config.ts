import { defineConfig } from 'vitest/config';

/** `pnpm test:docker`: what only a real Docker daemon can tell. Needs `pnpm docker:build` first. */
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: { include: ['packages/**/src/**/*.docker.test.ts'], testTimeout: 30_000 },
});
