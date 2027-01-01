import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import type { RunEnd } from '@leo/core/activity';

import { FAILED } from '@/data/changesFixture';
import { fixtureStore, SPEC } from '@/data/leoFixture';
import type { LeoState } from '@/data/leoState';
import { THEME_DIFF } from '@/data/themeFixture';
import { LeoContext } from '@/data/useLeo';

import { RunParts } from './RunParts';

const openRunDiff = vi.fn();

const view = (made: Partial<RunEnd>, runDiffs: LeoState['runDiffs'] = {}) => (
  <LeoContext value={{ ...fixtureStore({ runDiffs }), openRunDiff }}>
    <RunParts
      jobId="14"
      ending={{
        ...{ seq: 7, at: '2026-01-05T12:38:00.000Z', text: 'Done' },
        end: { outcome: 'ok', to: null, isBack: false, note: null, ...made },
      }}
    />
  </LeoContext>
);
const labels = () => screen.queryAllByRole('heading', { level: 2 }).map((each) => each.textContent);
const CHANGES = { files: 3, added: 6, removed: 1 };

it('shows the spec that the run wrote', () => {
  render(view({ spec: SPEC }));
  expect(labels()).toEqual(['Spec']);
  screen.getByText('Export the current table view as CSV.');
  expect(screen.getByRole('heading', { level: 3 }).textContent).toBe('Done when');
});

it('shows how its checks went, with what the failed one printed', () => {
  render(view({ checks: FAILED }));
  expect(labels()).toEqual(['Checks']);
  expect(screen.getByRole('group').textContent).toContain('expected 200 to be 429');
});

it('loads the changes of this run, and only of a run with changes', () => {
  openRunDiff.mockClear();
  const { rerender } = render(view({ checks: FAILED }));
  expect(openRunDiff).not.toHaveBeenCalled();
  rerender(view({ changes: CHANGES }));
  expect(labels()).toEqual(['Changes']);
  expect(openRunDiff.mock.calls).toEqual([['14', 7]]);
  rerender(view({ changes: CHANGES }, { 7: THEME_DIFF, 9: 'failed' }));
  expect(screen.getAllByRole('button')).toHaveLength(3);
  expect(openRunDiff).toHaveBeenCalledOnce();
});

it('has nothing for a run that made nothing', () => {
  const { container } = render(view({}));
  expect(container.textContent).toBe('');
});
