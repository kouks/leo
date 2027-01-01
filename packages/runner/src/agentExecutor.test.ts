import { must } from '@leo/core/assert';
import { describe, expect, it } from 'vitest';

import { createAgentExecutor } from './agentExecutor';
import { INIT, message, result, reviewContext, runAgent, WORKSPACE } from './agentFixture';
import { LEO_ENV } from './stepFixture';

const DONE = result({ structured_output: { outcome: 'changes', summary: 'The export is empty' } });

describe('an agent step', () => {
  it('reports its session, and then its outcome once the session is over', async () => {
    const { events } = await runAgent(await reviewContext(), [
      INIT,
      message({ type: 'assistant' }),
      DONE,
      message({ type: 'system', subtype: 'task_notification' }),
    ]);
    expect(events).toEqual([
      { event: { type: 'session', id: 'abc' }, sessionIsOver: false },
      {
        event: { type: 'ended', outcome: 'changes', note: 'The export is empty' },
        sessionIsOver: true,
      },
    ]);
  });

  it('gives the agent the step, the job and what the step before said', async () => {
    const { options, session } = await runAgent(await reviewContext(), [DONE]);
    expect(options).toMatchObject({
      model: 'opus',
      cwd: WORKSPACE.dir,
      systemPrompt: { append: 'Review the diff against the spec with fresh eyes.' },
    });
    expect(session.said).toEqual([
      'Do the step "Review", round 1.\n\n' +
        'The job\'s inputs:\n- ticket: LIN-482, "CSV export"\n\n' +
        'The step before says:\nAll 12 tests pass',
    ]);
  });

  it('allows the commands of the step and edits in the workspace, and asks nobody', async () => {
    const { options } = await runAgent(await reviewContext(), [DONE]);
    expect(options).toMatchObject({
      permissionMode: 'dontAsk',
      settingSources: [],
      tools: ['Bash', 'Read', 'Edit', 'Write', 'Grep', 'Glob'],
      allowedTools: ['Edit(/**)', 'Bash(git diff *)', 'Bash(rg *)'],
    });
  });

  it('asks for one of the outcomes of the step', async () => {
    const { options } = await runAgent(await reviewContext(), [DONE]);
    expect(options.outputFormat?.schema).toMatchObject({
      properties: { outcome: { type: 'string', enum: ['ok', 'changes'] } },
      required: ['outcome', 'summary'],
      additionalProperties: false,
    });
  });

  it("keeps the owner's environment to itself", async () => {
    const { options } = await runAgent(await reviewContext(), [DONE]);
    expect(options.env).toEqual({
      PATH: LEO_ENV.PATH,
      HOME: WORKSPACE.home,
      CLAUDE_CODE_OAUTH_TOKEN: 'claude-token',
      CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1',
      CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
    });
  });

  it('stops its session when the job stops', async () => {
    const context = await reviewContext();
    const job = new AbortController();
    const { options } = await runAgent({ ...context, signal: job.signal }, [DONE]);
    const session = must(options.abortController, 'The session cannot be stopped');
    expect(session.signal.aborted).toBe(false);
    job.abort();
    expect(session.signal.aborted).toBe(true);
    const late = await runAgent({ ...context, signal: job.signal }, [DONE]);
    expect(late.options.abortController?.signal.aborted).toBe(true);
  });
});

describe('an agent step fails', () => {
  it.each([
    [
      'when the session breaks off',
      [result({ subtype: 'error_during_execution', is_error: true, errors: ['Out of memory'] })],
      'The agent stopped: Out of memory',
    ],
    [
      'when it runs out of attempts',
      [result({ subtype: 'error_max_structured_output_retries', is_error: true, errors: [] })],
      'The agent stopped: error_max_structured_output_retries',
    ],
    [
      'when Claude refuses the token',
      [result({ is_error: true, result: '401 OAuth access token is invalid.' })],
      'The agent stopped: 401 OAuth access token is invalid.',
    ],
    ['without an outcome', [result({})], 'The agent ended without one of the outcomes'],
    [
      'on an outcome the step does not have',
      [result({ structured_output: { outcome: 'shrug', summary: '' } })],
      'The agent ended without one of the outcomes',
    ],
    ['when the session says nothing', [INIT], 'The agent stopped without an answer'],
  ])('%s', async (_name, messages, error) => {
    await expect(runAgent(await reviewContext(), messages)).rejects.toThrow(error);
  });

  it('when it needs a skill', async () => {
    const context = await reviewContext();
    const { step } = context;
    const definition = { ...step.definition, instructions: { skill: 'review' } };
    await expect(runAgent({ ...context, step: { ...step, definition } }, [DONE])).rejects.toThrow(
      '"review" uses a skill, which Leo cannot run yet',
    );
  });
});

it('refuses to start with an API key around', () => {
  const env = { ...LEO_ENV, ANTHROPIC_API_KEY: 'sk-ant-api' };
  const start = () => createAgentExecutor({ env, token: '', workspaceOf: () => WORKSPACE });
  expect(start).toThrow('ANTHROPIC_API_KEY is set');
});
