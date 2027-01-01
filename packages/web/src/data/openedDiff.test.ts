import { afterEach, expect, it, vi } from 'vitest';

import { createCell } from './cell';
import { stubLeo } from './leoServerFixture';
import { EMPTY } from './leoState';
import { createOpenedDiff } from './openedDiff';

afterEach(() => {
  vi.unstubAllGlobals();
});

/** What a job changed is in `leoStore.test.ts`. */
it('keeps what runs changed, and lets go of what failed when it starts over', async () => {
  const diff = { files: [], isCut: false };
  const leo = stubLeo({ '/api/jobs/14/diff?run=7': diff });
  const state = createCell(EMPTY);
  const { openRunDiff, reload } = createOpenedDiff(state);
  openRunDiff('14', 7);
  openRunDiff('14', 9);
  await vi.waitFor(() => {
    expect(state.get().runDiffs).toEqual({ 7: diff, 9: 'failed' });
  });
  expect(state.get().diff).toBeNull();

  reload();
  expect(state.get().runDiffs).toEqual({ 7: diff });
  expect(leo.asked).toHaveLength(2);
});
