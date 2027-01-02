import { describe, expect, it, vi } from 'vitest';

import type { StepReport } from './executor';
import { createReports } from './reports';

const SAID: StepReport = { type: 'output', text: 'Searching' };

/** A source whose next item comes when the test says so. */
const sourceOf = () => {
  const items = [Promise.withResolvers<string>(), Promise.withResolvers<string>()] as const;
  const isLeft = vi.fn();
  const source = {
    async *[Symbol.asyncIterator]() {
      try {
        for (const { promise } of items) yield await promise;
      } finally {
        isLeft();
      }
    },
  };
  return { items, isLeft, source };
};

describe('reports', () => {
  it('come while the next item is awaited, and resolve once their reader is back', async () => {
    const { items, source } = sourceOf();
    const reports = createReports();
    const all = reports.among(source);
    const first = all.next();
    const taken = vi.fn();
    void reports.report(SAID).then(taken);
    expect(await first).toEqual({ done: false, value: { report: SAID } });
    expect(taken).not.toHaveBeenCalled();
    const second = all.next();
    await vi.waitFor(() => {
      expect(taken).toHaveBeenCalledOnce();
    });
    items[0].resolve('one');
    expect(await second).toEqual({ done: false, value: { item: 'one' } });
    items[1].resolve('two');
    expect(await all.next()).toEqual({ done: false, value: { item: 'two' } });
    expect(await all.next()).toEqual({ done: true, value: undefined });
  });

  it('never resolve when the reader leaves, which ends the source', async () => {
    const { items, isLeft, source } = sourceOf();
    const reports = createReports();
    const all = reports.among(source);
    const taken = vi.fn();
    void reports.report(SAID).then(taken);
    await all.next();
    const left = all.return(undefined);
    items[0].reject(new Error('Cut short'));
    await left;
    expect(isLeft).toHaveBeenCalledOnce();
    expect(taken).not.toHaveBeenCalled();
  });

  it('pass on what ends the source', async () => {
    const { items, source } = sourceOf();
    items[0].reject(new Error('Out of memory'));
    await expect(createReports().among(source).next()).rejects.toThrow('Out of memory');
  });
});
