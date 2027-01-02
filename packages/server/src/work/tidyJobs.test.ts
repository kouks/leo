import { all, setup } from '@leo/core/engineFixture';
import type { Template } from '@leo/core/template';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { tidyJobs } from './tidyJobs';

const TEMPLATE: Template = {
  name: 'one-step',
  title: 'One step',
  inputs: { repo: { type: 'github.repository', required: true } },
  steps: { build: { use: { id: 'build', tag: 'latest' }, next: { ok: 'done' } } },
  limits: { max_rounds: 1, step_timeout_min: 600 },
};
const INPUTS = { repo: [{ ref: '/acme', title: 'acme' }] };
const HOUR_MS = 3_600_000;

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2027-01-02T12:00:00Z') });
});
afterEach(() => {
  vi.useRealTimers();
});

/** A Leo whose jobs end as they are told to. Notes what is done to their files, in order. */
const start = (kept: readonly string[] = []) => {
  const files = new Set(kept);
  const did: string[] = [];
  const complaints: string[] = [];
  const ends = new Map<string, (how: 'ok' | Error) => void>();
  const leo = setup(() => new Date());
  const engine = leo.engine(
    all(async function* ({ job, signal }) {
      files.add(job.id);
      const { promise, resolve, reject } = Promise.withResolvers<'ok'>();
      ends.set(job.id, (how) => {
        if (how === 'ok') resolve(how);
        else reject(how);
      });
      signal.addEventListener('abort', () => {
        // A container takes a moment to go.
        setTimeout(() => {
          did.push(`end ${job.id}`);
          reject(new Error('aborted'));
        }, 1000);
      });
      yield { type: 'ended', outcome: await promise };
    }),
  );
  const collect = vi.fn(({ jobId }: { readonly jobId: string }) => {
    did.push(`save ${jobId}`);
    return Promise.resolve({ commit: 'abc' });
  });
  const tidy = () =>
    tidyJobs({
      log: leo.log,
      files: {
        isMade: () => true,
        kept: () => Promise.resolve([...files]),
        remove: (jobId) => {
          did.push(`remove ${jobId}`);
          files.delete(jobId);
          return Promise.resolve();
        },
      },
      clones: { collect },
      ended: engine.ended,
      keepFailedHours: 24,
      complain: (line) => complaints.push(line),
    });
  const job = async () => {
    const id = engine.startJob(TEMPLATE, INPUTS);
    await pass();
    return id;
  };
  return { engine, tidy, collect, did, complaints, job, end: (id: string) => ends.get(id) };
};

const pass = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

describe('the files of a job', () => {
  it('go once it is done, after its last commit is safe', async () => {
    const { tidy, job, end, did } = start();
    const stop = tidy();
    const id = await job();
    await pass(5 * HOUR_MS);
    expect(did).toEqual([]);
    end(id)?.('ok');
    await pass();
    expect(did).toEqual(['save 1', 'remove 1']);
    await stop();
  });

  it('go once it is stopped, but not before its step has ended', async () => {
    const { engine, tidy, job, did } = start();
    const stop = tidy();
    engine.stop(await job());
    await pass(999);
    expect(did).toEqual([]);
    await pass(1);
    expect(did).toEqual(['end 1', 'save 1', 'remove 1']);
    await stop();
  });

  it('stay a day when it failed', async () => {
    const { tidy, job, end, did } = start();
    const stop = tidy();
    end(await job())?.(new Error('Broken'));
    await pass(23 * HOUR_MS);
    expect(did).toEqual([]);
    await pass(HOUR_MS);
    expect(did).toEqual(['save 1', 'remove 1']);
    await stop();
  });

  it('stay when its last commit cannot be saved, and the owner is told once', async () => {
    const { tidy, job, end, did, collect, complaints } = start();
    const stop = tidy();
    collect.mockRejectedValue(new Error('No branch leo/1'));
    end(await job())?.('ok');
    await pass(3 * HOUR_MS);
    expect(did).toEqual([]);
    expect(complaints).toEqual(['Job 1 is over, and keeps its files: No branch leo/1']);
    await stop();
  });

  it('that were left go at the start, but not those of a job that goes on', async () => {
    const { tidy, job, did } = start(['7']);
    await job();
    const stop = tidy();
    await pass();
    // Nobody knows what job 7 was.
    expect(did).toEqual(['remove 7']);
    await stop();
  });

  it('are left alone once Leo stops', async () => {
    const { tidy, job, end, did } = start();
    const stop = tidy();
    const id = await job();
    await stop();
    end(id)?.('ok');
    await pass(2 * HOUR_MS);
    expect(did).toEqual([]);
  });
});
