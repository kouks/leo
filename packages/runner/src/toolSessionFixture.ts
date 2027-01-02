import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { must } from '@leo/core/assert';
import type { StepContext, StepEvent } from '@leo/core/executor';
import type { AgentAccess, AgentStep } from '@leo/core/step';

import { createAgentExecutor } from './agentExecutor';
import type { ToolsOf } from './leoTool';
import { contextAt } from './stepFixture';

type Result = {
  readonly content?: readonly { readonly text: string }[];
  readonly isError?: boolean;
  readonly tools?: readonly { readonly name: string; readonly inputSchema: unknown }[];
};

/** What the stand-in for Claude saw, and what became of its calls. */
type Seen = {
  readonly results: readonly Result[];
  readonly argv: readonly string[];
  readonly env: Readonly<Record<string, string>>;
};

export type ToolCall = {
  readonly server: string;
  readonly tool?: string;
  readonly input?: Readonly<Record<string, unknown>>;
};

type Given = {
  readonly access?: Partial<AgentAccess>;
  readonly toolsOf: ToolsOf;
  readonly calls: readonly ToolCall[];
};

const contextWith = async (access: Given['access'], calls: Given['calls']) => {
  const context = await contextAt('review');
  const step = context.step.definition as AgentStep;
  const definition = { ...step, access: { ...step.access, ...access } };
  return { ...context, step: { ...context.step, definition }, note: JSON.stringify(calls) };
};

/** Runs a step whose agent makes these calls, with the real SDK between it and Leo. */
export const callTools = async ({ access, toolsOf, calls }: Given) => {
  const folder = mkdtempSync(path.join(tmpdir(), 'leo-'));
  const context: StepContext = await contextWith(access, calls);
  const executor = createAgentExecutor({
    env: process.env,
    readToken: () => 'claude-token',
    claudePath: path.join(import.meta.dirname, 'toolClaudeFixture.ts'),
    workspaceOf: () =>
      Promise.resolve({ dir: folder, home: folder, inputs: folder, files: [], base: 'abc123' }),
    toolsOf,
  });
  const events: StepEvent[] = [];
  for await (const event of executor.run(context)) events.push(event);
  rmSync(folder, { recursive: true });
  const end = must(events.at(-1), 'It said nothing');
  const note = end.type === 'ended' ? end.note : undefined;
  const reports = events.filter(({ type }) => type === 'output' || type === 'writing');
  return { reports, seen: JSON.parse(must(note, 'It did not end')) as Seen };
};
