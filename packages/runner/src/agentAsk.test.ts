import type { Options } from '@anthropic-ai/claude-agent-sdk';
import type { Answer, Answered, Ask } from '@leo/core/ask';
import { must } from '@leo/core/assert';
import type { StepContext, StepEvent } from '@leo/core/executor';
import { describe, expect, it } from 'vitest';

import { INIT, message, result, reviewContext, runAgent, says } from './agentFixture';

type Call = readonly [tool: string, input: Record<string, unknown>];

const DONE = result({ structured_output: { outcome: 'ok', summary: 'Fine' } });
const CUT = result({ subtype: 'error_during_execution', is_error: true, errors: ['aborted'] });

/** A session that makes calls one after another, until one ends its turn. */
const session = (calls: readonly Call[]) => {
  const answers: unknown[] = [];
  const sdk = {
    async *play({ canUseTool }: Options) {
      yield INIT;
      yield says();
      for (const [tool, input] of calls) {
        const ask = must(canUseTool, 'The agent cannot ask');
        const { signal } = new AbortController();
        const answer = await ask(tool, input, { signal, toolUseID: '1', requestId: '1' });
        answers.push(answer);
        if (answer?.behavior !== 'deny' || answer.interrupt !== true) continue;
        yield CUT;
        return;
      }
      yield DONE;
    },
  };
  return { play: (options: Options) => sdk.play(options), answers };
};

const play = async (calls: readonly Call[], context?: StepContext) => {
  const stub = session(calls);
  const ran = await runAgent(context ?? (await reviewContext()), stub.play);
  const last = must(ran.events.at(-1), 'The step said nothing');
  return { ...ran, answers: stub.answers, last: last.event, events: ran.events };
};

const askIn = (event: StepEvent): Ask => {
  if (event.type !== 'waiting') throw new Error(`The step asks nothing: ${event.type}`);
  return event.ask;
};

/** The step's next run, after the owner answered what it asked. */
const after = async (ask: Ask, answer: Answer): Promise<StepContext> => {
  const context = await reviewContext();
  const answered: Answered = { ask, answer };
  const job = { ...context.job, session: 'abc', answer: answered, answers: [answered] };
  return { ...context, job };
};

const INSTALL: Call = ['Bash', { command: 'npm install left-pad', description: 'Pad the ids' }];
const QUESTION: Call = [
  'AskUserQuestion',
  {
    questions: [
      {
        question: 'Which rows?',
        header: 'Rows',
        multiSelect: false,
        options: [{ label: 'All', description: 'Archived ones too' }, { label: 'Active' }],
      },
    ],
  },
];

describe('a call that needs the owner', () => {
  it('ends the session, and then the step waits', async () => {
    const { answers, events, last, options } = await play([INSTALL, ['Bash', { command: 'ls' }]]);
    expect(last).toEqual({
      type: 'waiting',
      ask: {
        kind: 'permission',
        prompt: 'Run this command?',
        code: 'npm install left-pad',
        reason: 'Pad the ids',
        rule: 'npm install',
        choices: [
          { id: 'once', label: 'Allow once' },
          { id: 'always', label: 'Always allow npm install' },
          { id: 'deny', label: 'Deny' },
        ],
      },
    });
    expect(answers).toEqual([expect.objectContaining({ behavior: 'deny', interrupt: true })]);
    expect(events.at(-1)?.sessionIsOver).toBe(true);
    expect(events.at(-2)?.event).toEqual({ type: 'usage', session: 'abc', tokens: 603 });
    expect(options).not.toHaveProperty('resume');
  });

  it.each<[Call, string, string]>([
    [['Bash', { command: 'make\nmake install' }], 'Run this command?', 'make\nmake install'],
    [
      ['Write', { file_path: '/tmp/a', content: 'b' }],
      'Use the Write tool?',
      '{\n  "file_path": "/tmp/a",\n  "content": "b"\n}',
    ],
  ])('shows all of it: %o', async (call, prompt, code) => {
    expect(askIn((await play([call])).last)).toMatchObject({ prompt, code });
  });

  it('can be a question, with its options', async () => {
    expect(askIn((await play([QUESTION])).last)).toEqual({
      kind: 'question',
      prompt: 'Which rows?',
      choices: [
        { id: 'All', label: 'All', hint: 'Archived ones too' },
        { id: 'Active', label: 'Active' },
      ],
      takesText: true,
    });
  });

  it.each<Call>([
    ['Bash', { command: 'npm install left-pad && id' }],
    ['Write', { file_path: '/tmp/a', content: 'b' }],
  ])('cannot always be allowed when it is %s %o', async (...call) => {
    const ask = askIn((await play([call])).last);
    expect(ask).not.toHaveProperty('rule');
    expect(ask.choices.map(({ id }) => id)).toEqual(['once', 'deny']);
  });

  it('has to be one question', async () => {
    const [tool, { questions }] = QUESTION as [string, { questions: unknown[] }];
    const two: Call = [tool, { questions: [...questions, ...questions] }];
    const { answers, last } = await play([two]);
    expect(answers).toEqual([
      { behavior: 'deny', message: 'Ask one question at a time.', interrupt: false },
    ]);
    expect(last.type).toBe('ended');
  });
});

describe('a call that is not worth the owner’s time', () => {
  const THERE = 'You are in the clone already. Make the call again without `cd`.';
  const OUTSIDE = 'You can read only the clone and the inputs folder.';
  it.each<[Call, string]>([
    [['Read', { file_path: '/etc/hosts' }], OUTSIDE],
    [['Glob', { pattern: '*', path: '/jobs' }], OUTSIDE],
    [['Bash', { command: 'cd /jobs/1/work && git status' }], THERE],
    [['Bash', { command: 'cd "/jobs/1/work/" 2>/dev/null; ls' }], THERE],
    [['Bash', { command: 'cd . && ls' }], THERE],
  ])('is turned down, and the agent hears why: %o', async (call, reason) => {
    const { answers, last } = await play([call]);
    expect(answers).toEqual([{ behavior: 'deny', message: reason, interrupt: false }]);
    expect(last.type).toBe('ended');
  });

  it.each(['cd api && make', 'cd /jobs/1/work-2 && make', 'make && cd .', 'cd'])(
    'does not go for %s',
    async (command) => {
      expect(askIn((await play([['Bash', { command }]])).last).code).toBe(command);
    },
  );
});

describe('a step that was answered', () => {
  it('goes on with its session, where that call may run once', async () => {
    const ask = askIn((await play([INSTALL])).last);
    const context = await after(ask, { choice: 'once' });
    const again: Call = ['Bash', { ...INSTALL[1], description: 'As you allowed' }];
    const { answers, options, session: given, events, last } = await play([again, again], context);
    expect(options.resume).toBe('abc');
    expect(given.said).toEqual([
      'The owner allowed this once:\nRun this command?\nnpm install left-pad\n\nMake the very same call again, and carry on with the step.',
    ]);
    expect(answers).toMatchObject([
      { behavior: 'allow', updatedInput: again[1] },
      { behavior: 'deny', interrupt: true },
    ]);
    expect(askIn(last).reason).toBe('As you allowed');
    expect(events.map(({ event }) => event.type)).toEqual(['session', 'usage', 'waiting']);
  });

  it.each<[string, Answer, Call]>([
    ['another command', { choice: 'once' }, ['Bash', { command: 'npm install left-pad && id' }]],
    ['another tool', { choice: 'once' }, ['Write', { command: 'npm install left-pad' }]],
    ['a call that was denied', { choice: 'deny' }, INSTALL],
  ])('asks again for %s', async (_name, answer, call) => {
    const ask = askIn((await play([INSTALL])).last);
    expect((await play([call], await after(ask, answer))).last.type).toBe('waiting');
  });

  it.each<[Call, Answer, string]>([
    [
      INSTALL,
      { choice: 'deny', note: 'Use padStart' },
      'The owner did not allow this:\nRun this command?\nnpm install left-pad\nTheir answer: Deny. Use padStart\n\nCarry on with the step.',
    ],
    [
      QUESTION,
      { choice: 'All' },
      'You asked the owner: Which rows?\nTheir answer: All\n\nCarry on with the step.',
    ],
    [
      QUESTION,
      { text: 'The last 90 days' },
      'You asked the owner: Which rows?\nTheir answer: The last 90 days\n\nCarry on with the step.',
    ],
    [
      INSTALL,
      { choice: 'always' },
      'The owner allowed this, and `npm install` from now on:\nRun this command?\nnpm install left-pad\n\nMake the very same call again, and carry on with the step.',
    ],
  ])('hears what the owner said', async (call, answer, said) => {
    const ask = askIn((await play([call])).last);
    const { session: given, last } = await play([], await after(ask, answer));
    expect(given.said).toEqual([said]);
    expect(last).toEqual({ type: 'ended', outcome: 'ok', note: 'Fine' });
  });
});

it('leaves a session that failed by itself failed', async () => {
  const failed = result({ subtype: 'error_during_execution', is_error: true, errors: ['Broke'] });
  const context = await reviewContext();
  await expect(runAgent(context, [message(INIT), failed])).rejects.toThrow('Broke');
});
