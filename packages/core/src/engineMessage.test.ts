import { describe, expect, it, vi } from 'vitest';

import { INPUTS, setup, TEMPLATE } from './engineFixture';
import type { StepExecutor } from './executor';
import { fakeExecutors, type FakeScript } from './fakeExecutors';
import { FAKE_SCENARIOS } from './fakeScenarios';

type Run = StepExecutor['run'];

const ok = { type: 'ended', outcome: 'ok' } as const;

/** A job whose agents run as given, and what each of them was told at its start. */
const start = (run: Run) => {
  const leo = setup();
  const told: string[][] = [];
  /** A new run of Leo. */
  const open = (agentRun: Run) => {
    const agent: StepExecutor = {
      run: (context) => {
        told.push(context.job.messages.map(({ text }) => text));
        return agentRun(context);
      },
    };
    return leo.engine({ ...fakeExecutors(), agent });
  };
  const engine = open(run);
  engine.startJob(TEMPLATE, INPUTS);
  return { leo, told, open, engine };
};

/** An agent that listens until it has had enough. Only the spec does. */
const listener = (heard: string[]): Run =>
  async function* ({ job, messages }) {
    if (job.currentStep === 'spec') {
      for await (const text of messages) {
        heard.push(text);
        yield { type: 'read', messages: 1 };
        if (text === 'Enough') break;
      }
    }
    yield ok;
  };

/** An agent that hears nothing, and ends once it is told to or cut short. */
const deaf = () => {
  const end = Promise.withResolvers<undefined>();
  const agent: StepExecutor = {
    async *run({ signal }) {
      signal.addEventListener('abort', () => {
        end.resolve(undefined);
      });
      await end.promise;
      yield ok;
    },
  };
  return {
    ...agent,
    end: () => {
      end.resolve(undefined);
    },
  };
};

describe('a message', () => {
  it('reaches the agent at work, and does not stop it', async () => {
    const heard: string[] = [];
    const { leo, engine, told } = start(listener(heard));
    await vi.waitFor(() => expect(told).toHaveLength(1));
    for (const text of ['Smaller', 'And faster']) engine.message('1', text);
    await vi.waitFor(() => expect(heard).toEqual(['Smaller', 'And faster']));
    expect(leo.job()).toMatchObject({ status: 'running', currentStep: 'spec' });
    engine.message('1', 'Enough');
    await engine.idle();
    expect(heard).toEqual(['Smaller', 'And faster', 'Enough']);
    // The next agents know it from the start.
    expect(told).toEqual([[], heard, heard]);
  });

  it('reaches only its own job', async () => {
    const heard: string[] = [];
    const { leo, engine, told } = start(listener(heard));
    engine.startJob(TEMPLATE, INPUTS);
    await vi.waitFor(() => expect(told).toHaveLength(2));
    engine.message('2', 'Enough');
    await vi.waitFor(() => expect(leo.job('2').status).toBe('done'));
    expect(heard).toEqual(['Enough']);
    expect(leo.job('1').currentStep).toBe('spec');
  });

  it('goes to the next agent when its own ends without reading it', async () => {
    const agent = deaf();
    const { engine, told } = start(agent.run);
    await vi.waitFor(() => expect(told).toHaveLength(1));
    engine.message('1', 'Smaller');
    agent.end();
    await engine.idle();
    expect(told.slice(0, 2)).toEqual([[], ['Smaller']]);
  });

  it('is there for the next Leo when nobody read it', async () => {
    const { engine, told, open } = start(deaf().run);
    await vi.waitFor(() => expect(told).toHaveLength(1));
    engine.message('1', 'Smaller');
    await engine.close();
    const next = open(fakeExecutors().agent.run);
    next.carryOn();
    await next.idle();
    expect(told.slice(0, 2)).toEqual([[], ['Smaller']]);
  });

  it('is not lost while the agent that asked is still ending', async () => {
    const ended = Promise.withResolvers<undefined>();
    const { engine, told } = start(async function* ({ job }) {
      try {
        yield job.currentStep !== 'spec' || job.answer !== null
          ? ok
          : {
              type: 'waiting',
              ask: { kind: 'question', prompt: 'How?', choices: [], takesText: true },
            };
      } finally {
        if (job.answer === null) await ended.promise;
      }
    });
    await vi.waitFor(() => expect(engine.inbox()).toHaveLength(1));
    engine.resolve(engine.inbox()[0]?.id ?? '', { text: 'Well' });
    engine.message('1', 'Smaller');
    ended.resolve(undefined);
    await engine.idle();
    expect(told.slice(0, 2)).toEqual([[], ['Smaller']]);
  });
});

describe('a message that nobody would hear', () => {
  it.each<[string, string, FakeScript]>([
    ['is over', 'The job is over', {}],
    ['waits', 'The job waits for your answer', FAKE_SCENARIOS.sensitive],
  ])('is refused when the job %s', async (_name, problem, script) => {
    const leo = setup();
    const engine = leo.engine(fakeExecutors(script));
    engine.startJob(TEMPLATE, INPUTS);
    await engine.idle();
    const before = leo.log.eventsOf('1');
    expect(() => {
      engine.message('1', 'Smaller');
    }).toThrow(`Cannot message job 1: ${problem}`);
    expect(leo.log.eventsOf('1')).toEqual(before);
  });
});
