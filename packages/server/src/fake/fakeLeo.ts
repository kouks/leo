import { setTimeout } from 'node:timers/promises';

import { createEngine } from '@leo/core/engine';
import type { Job } from '@leo/core/job';

import type { CommitRange } from '../git/jobClones';
import { openLeo, readTemplate } from '../leo';
import { CAST, castOf, type FakeJob } from './cast';
import { fakeActors } from './fakeActors';
import { fakeDiff, filesIn } from './fakeChange';
import { FAKE_INTEGRATIONS, FAKE_SETTINGS } from './fakeIntegrations';
import { VIEWS } from './fakeViews';

const MINUTE_MS = 60_000;

/** How long after one thing the next one happens. */
const PACE_MS = 2000;

/** Longer than any past takes to play. */
const MAX_WAIT_MS = 60 * MINUTE_MS;

/** It keeps nothing that would need tidying. */
const tidy = () => () => Promise.resolve();

/** Waits until the signal aborts, and then throws. */
const untilClosed = (signal: AbortSignal) => setTimeout(MAX_WAIT_MS, undefined, { signal });

const inputsOf = ({
  source,
  name,
  repository = 'acme/web',
}: Pick<FakeJob, 'source' | 'name' | 'repository'>): Job['inputs'] => ({
  ticket: [{ ref: source, title: name, url: `https://linear.app/acme/issue/${source}` }],
  repo: [{ ref: repository, title: repository, url: `https://github.com/${repository}` }],
});

/**
 * A Leo in memory, as if it had been stopped in the middle of its work. The engine carries on with
 * the jobs that were running, as after any restart.
 */
export const openFakeLeo = async (paceMs = PACE_MS) => {
  let past: number | null = null;
  const now = (): Date => {
    if (past === null) return new Date();
    past += MINUTE_MS;
    return new Date(Math.min(past, Date.now()));
  };
  const leo = openLeo(':memory:', { now, integrations: FAKE_INTEGRATIONS });

  /** Runs a job up to where the cast has it. */
  const play = async ({ minutesAgo, at, then, ...about }: FakeJob): Promise<void> => {
    past = Date.now() - minutesAgo * MINUTE_MS;
    const { promise: isThere, resolve: arrive } = Promise.withResolvers<undefined>();
    const executors = fakeActors(async ({ job, round, signal }) => {
      if (job.currentStep !== at?.step || round !== at.round) return;
      arrive(undefined);
      await untilClosed(signal);
    });
    const engine = createEngine({ ...leo, executors });
    const jobId = engine.startJob(readTemplate('implement-feature'), inputsOf(about));
    await Promise.race([isThere, engine.idle()]);
    await engine.close();
    if (then !== undefined) leo.log.append({ jobId, ...then });
  };
  for (const job of CAST) await play(job);
  past = null;
  VIEWS.forEach(leo.views.add);
  for (const [id, config] of Object.entries(FAKE_SETTINGS)) {
    await leo.integrations.change(id, { isEnabled: true, config });
  }

  const executors = fakeActors(({ signal }) => setTimeout(paceMs, undefined, { signal }));
  const diffOf = (job: Job, { from }: CommitRange) =>
    Promise.resolve(fakeDiff(filesIn(castOf(job).files, from === null)));
  const leave = () => {
    leo.db.close();
    return Promise.resolve();
  };
  return { ...leo, executors, diffOf, hasBranch: () => Promise.resolve(true), tidy, leave };
};
