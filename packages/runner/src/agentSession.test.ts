import type { Options } from '@anthropic-ai/claude-agent-sdk';
import { must } from '@leo/core/assert';
import { expect, it } from 'vitest';

import { reviewContext, WORKSPACE } from './agentFixture';
import { openSession } from './agentSession';
import { LEO_ENV } from './stepFixture';

const CONTAINER = { image: 'leo-agent', volumes: {}, network: 'none', labels: {} };

/** A session where nobody says anything. */
const silence = { [Symbol.asyncIterator]: () => [][Symbol.iterator]() as never };

it('runs the Claude Code of a container in it, with none of the environment of Leo', async () => {
  const sessions: Options[] = [];
  openSession(
    {
      env: LEO_ENV,
      readToken: () => 'claude-token',
      claudePath: '/opt/claude',
      query: ({ options }) => {
        sessions.push(options);
        return silence;
      },
    },
    {
      context: await reviewContext(),
      workspace: {
        ...WORKSPACE,
        containers: { agent: CONTAINER, script: CONTAINER },
      },
      prompt: silence,
      canUseTool: () => Promise.reject(new Error('Nobody asked')),
      report: () => Promise.reject(new Error('Nothing to report')),
    },
  );
  const { env, pathToClaudeCodeExecutable, spawnClaudeCodeProcess } = must(sessions[0], 'None');
  expect(pathToClaudeCodeExecutable).toBe('claude');
  expect(spawnClaudeCodeProcess).toBeTypeOf('function');
  expect(env).toMatchObject({ CLAUDE_CONFIG_DIR: WORKSPACE.home });
  expect(Object.keys(env ?? {})).not.toEqual(expect.arrayContaining(['PATH']));
  expect(Object.keys(env ?? {})).not.toEqual(expect.arrayContaining(['HOME']));
});
