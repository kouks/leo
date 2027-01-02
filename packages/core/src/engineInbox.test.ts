import { describe, expect, it } from 'vitest';

import { all, ASK, INPUTS, setup, TEMPLATE } from './engineFixture';
import type { StepContext } from './executor';
import { fakeExecutors, type FakeScript } from './fakeExecutors';
import { FAKE_SCENARIOS } from './fakeScenarios';

/** A Leo whose one job has gone as far as it can, and what every step was given. */
const play = async (script: FakeScript) => {
  const leo = setup();
  const contexts: StepContext[] = [];
  const fake = fakeExecutors(script).agent;
  const engine = leo.engine(
    all((context) => {
      contexts.push(context);
      return fake.run(context);
    }),
  );
  engine.startJob(TEMPLATE, INPUTS);
  await engine.idle();
  return { ...leo, engine, contexts };
};

/** The id of the oldest open item. */
const first = ({ engine }: Awaited<ReturnType<typeof play>>) => engine.inbox()[0]?.id ?? '';

describe('a spec that the owner approves', () => {
  it('waits for them, comes back with what they say, and then lets the job go on', async () => {
    const leo = setup();
    const contexts: StepContext[] = [];
    const engine = leo.engine(
      all((context) => {
        contexts.push(context);
        return fakeExecutors().agent.run(context);
      }),
    );
    engine.startJob(TEMPLATE, INPUTS, { approve: ['spec'], notes: 'Be quick' });
    await engine.idle();
    const [item] = engine.inbox();
    expect(item).toMatchObject({
      step: 'spec',
      ask: { kind: 'plan', prompt: 'Approve the spec?' },
    });
    expect(leo.job()).toMatchObject({ status: 'waiting', currentStep: 'spec' });
    expect(() => {
      engine.resolve(item?.id ?? '', { choice: 'changes' });
    }).toThrow('needs a note');

    engine.resolve(item?.id ?? '', { choice: 'changes', note: 'Also PDF' });
    await engine.idle();
    const { job, round } = contexts.at(-1) ?? {};
    expect([job?.currentStep, round]).toEqual(['spec', 2]);
    expect(job?.answers.map(({ answer }) => answer)).toEqual([
      { choice: 'changes', note: 'Also PDF' },
    ]);

    // A Leo that starts while it waits has it in its inbox too.
    const next = leo.engine(fakeExecutors());
    next.carryOn();
    next.resolve(next.inbox()[0]?.id ?? '', { choice: 'approve' });
    await next.idle();
    expect(leo.path().slice(0, 3)).toEqual(['spec', 'spec', 'build']);
    expect(leo.job()).toMatchObject({ status: 'done', options: { notes: 'Be quick' } });
  });
});

describe('a human step', () => {
  const ITEM = {
    jobId: '1',
    step: 'your_review',
    raisedAt: '1970-01-01T00:00:00.000Z',
    ask: {
      kind: 'question',
      prompt: 'Approve this change?',
      choices: [
        { id: 'approve', label: 'Approve' },
        { id: 'changes', label: 'Send back to Build', needsNote: true },
      ],
    },
  };

  it('waits in the inbox until the owner answers', async () => {
    const leo = await play(FAKE_SCENARIOS.sensitive);
    expect(leo.engine.inbox()).toMatchObject([ITEM]);
    leo.engine.resolve(first(leo), { choice: 'approve' });
    expect(leo.engine.inbox()).toEqual([]);
    await leo.engine.idle();
    expect(leo.path().slice(-4)).toEqual(['your_review', 'open_pr', 'watch_ci', 'done']);
  });

  it('sends the job back with the note', async () => {
    const leo = await play(FAKE_SCENARIOS.sensitive);
    leo.engine.resolve(first(leo), { choice: 'changes', note: 'Keep the old route' });
    await leo.engine.idle();
    const after = leo.contexts.findLastIndex(({ job }) => job.currentStep === 'your_review');
    expect(leo.contexts[after + 1]).toMatchObject({
      step: { id: 'build' },
      round: 2,
      note: 'Keep the old route',
    });
  });

  it('takes only an answer that fits, and only once', async () => {
    const leo = await play(FAKE_SCENARIOS.sensitive);
    const events = leo.log.eventsSince(0);
    const id = first(leo);
    const refused = [
      [id, { choice: 'changes' }, 'needs a note'],
      [id, { text: 'Looks good' }, 'not free text'],
      ['99', { choice: 'approve' }, 'Nothing with the id 99'],
    ] as const;
    for (const [item, answer, reason] of refused) {
      expect(() => {
        leo.engine.resolve(item, answer);
      }).toThrow(reason);
    }
    expect(leo.log.eventsSince(0)).toEqual(events);

    leo.engine.resolve(id, { choice: 'approve' });
    expect(() => {
      leo.engine.resolve(id, { choice: 'approve' });
    }).toThrow(`Nothing with the id ${id}`);
    await leo.engine.idle();
    expect(leo.job().status).toBe('done');
  });
});

describe('the round limit', () => {
  const spent = { checks: ['fail', 'fail', 'fail', 'fail'] };

  it('asks for one more round, each time', async () => {
    const leo = await play(spent);
    expect(leo.engine.inbox()).toMatchObject([
      { step: 'build', ask: { prompt: 'Build has had its 3 rounds. Give it another?' } },
    ]);
    leo.engine.resolve(first(leo), { choice: 'another' });
    await leo.engine.idle();
    expect(leo.job()).toMatchObject({ currentStep: 'build', rounds: { build: 4, checks: 3 } });
    expect(leo.engine.inbox()).toMatchObject([{ step: 'checks' }]);
  });

  it('stops the job when the owner has had enough', async () => {
    const leo = await play(spent);
    leo.engine.resolve(first(leo), { choice: 'stop' });
    expect(leo.job().status).toBe('stopped');
    expect(leo.engine.inbox()).toEqual([]);
  });
});

/** A Leo whose step asks, and is slow to end after that. Its next run ends once it is cut short. */
const slowToEnd = () => {
  const seen: string[] = [];
  const { promise: cleanedUp, resolve: cleanUp } = Promise.withResolvers<undefined>();
  const leo = setup();
  const engine = leo.engine(
    all(async function* ({ job, signal }) {
      const [answered] = job.answers;
      if (answered === undefined) {
        try {
          yield { type: 'waiting', ask: ASK };
        } finally {
          await cleanedUp;
          seen.push('asked');
        }
      }
      seen.push(JSON.stringify(answered?.answer));
      await new Promise((resolve) => {
        signal.addEventListener('abort', resolve);
      });
      seen.push('cut short');
    }),
  );
  engine.startJob(TEMPLATE, INPUTS);
  return { ...leo, engine, seen, cleanUp };
};

const turn = () => new Promise(setImmediate);

describe('an item from a step', () => {
  it('runs the step again with the answer, once its last run is over', async () => {
    const { engine, seen, cleanUp, job } = slowToEnd();
    await turn();
    engine.resolve(engine.inbox()[0]?.id ?? '', { text: 'All of them' });
    await turn();
    expect(seen).toEqual([]);
    cleanUp(undefined);
    await turn();
    expect(seen).toEqual(['asked', '{"text":"All of them"}']);
    expect(job()).toMatchObject({ status: 'running', rounds: { spec: 1 } });

    engine.stop('1');
    await engine.idle();
    expect(seen.at(-1)).toBe('cut short');
  });

  it('comes after the ones that were raised before it', async () => {
    const leo = setup();
    const engine = leo.engine(fakeExecutors({ spec: [null] }));
    for (const inputs of [INPUTS, INPUTS, INPUTS]) engine.startJob(TEMPLATE, inputs);
    await engine.idle();
    expect(engine.inbox().map(({ jobId }) => jobId)).toEqual(['1', '2', '3']);
    engine.stop('2');
    expect(engine.inbox().map(({ jobId }) => jobId)).toEqual(['1', '3']);
  });
});
