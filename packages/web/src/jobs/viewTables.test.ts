import type { JobSummary } from '@leo/core/api';
import { describe, expect, it, vi } from 'vitest';

import { jobOf, TEMPLATE } from '@/data/leoFixture';

import { ALL, type View } from './view';
import { tableOf } from './viewTables';

const known = { templates: [TEMPLATE], now: Date.now() };
/** Two that go on and twelve that are over. */
const JOBS: readonly JobSummary[] = Array.from({ length: 14 }, (_, index) =>
  jobOf({ id: String(index), status: index < 2 ? 'running' : 'done' }),
);

const tableIn = (view: View, whole: readonly string[] = []) => {
  const onWhole = vi.fn();
  const group = { id: TEMPLATE.name, title: TEMPLATE.title, jobs: JOBS };
  return { ...tableOf(group, { view, known, whole, onWhole }), onWhole };
};

describe('a table of jobs', () => {
  it('begins with ten that are over, and counts them all', () => {
    const table = tableIn(ALL);
    if (!('matrix' in table)) throw new Error('Not a matrix');
    expect(table.matrix.jobs).toHaveLength(12);
    expect(table.matrix.count).toBe(14);
    expect(table.matrix.more?.count).toBe(2);
    table.matrix.more?.onPress();
    expect(table.onWhole).toHaveBeenCalledWith(TEMPLATE.name);
  });

  it('has them all when the owner asked for them', () => {
    const table = tableIn(ALL, [TEMPLATE.name]);
    if (!('matrix' in table)) throw new Error('Not a matrix');
    expect(table.matrix.jobs).toHaveLength(14);
    expect(table.matrix.more).toBeUndefined();
  });

  it('never leaves out one that goes on', () => {
    const working = Array.from({ length: 14 }, (_, index) => jobOf({ id: String(index) }));
    const group = { id: 'working', title: 'Working', jobs: working };
    const table = tableOf(group, { view: ALL, known, whole: [], onWhole: vi.fn() });
    expect('list' in table && table.list.jobs).toHaveLength(14);
  });

  it('is a list when the group only has the name of a template', () => {
    const table = tableIn({ ...ALL, group: 'repository' });
    if (!('list' in table)) throw new Error('Not a list');
    expect(table.list.group).toEqual({ title: TEMPLATE.title, count: 14 });
  });
});
