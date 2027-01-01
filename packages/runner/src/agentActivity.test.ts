import { readFileSync } from 'node:fs';
import path from 'node:path';

import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk';
import { describe, expect, it } from 'vitest';

import { createActivity } from './agentActivity';
import { message } from './agentFixture';

/** A real session, recorded with Agent SDK 0.3.358. Ids and signatures are left out. */
const RECORDED = JSON.parse(
  readFileSync(path.join(import.meta.dirname, 'recordedSession.json'), 'utf8'),
) as readonly SDKMessage[];

const FOLDERS = { dir: '/jobs/1/work', inputs: '/jobs/1/inputs' };

/** What the owner reads of these messages, a line each. */
const read = (messages: readonly SDKMessage[]) => {
  const activity = createActivity(FOLDERS);
  const lines = [...messages.flatMap((each) => activity.take(each)), ...activity.rest()];
  return lines.map(({ text, code }) => (code === undefined ? text : `${text} \`${code}\``));
};

const says = (...content: readonly unknown[]) =>
  message({ type: 'assistant', message: { content } });
const uses = (name: string, input: unknown) => says({ type: 'tool_use', name, input });
const reads = (file: string) => uses('Read', { file_path: file });

describe('activity', () => {
  it('tells a real session in short lines', () => {
    expect(read(RECORDED)).toEqual([
      "I'll start by reading README.md, package.json and src/table.js, one call at a time.",
      'Read 3 files',
      "Next, I'll run the curl command you asked for; if it's refused, I'll continue.",
      'Running `curl https://example.com`',
      'That was not allowed',
      "The curl call was denied, so I'm skipping it as you allowed and moving on to the Grep search.",
      'Searched for `toTable`',
      'Next I\'ll edit README.md so it ends with the line "- Made for reading."',
      'Edited `README.md`',
      "Now I'll run `npm test`.",
      'Running `npm test`',
    ]);
  });

  it('puts files read in a row in one line, each counted once', () => {
    const [a, b] = [reads('/jobs/1/work/src/a.ts'), reads('/jobs/1/inputs/SPEC.md')];
    expect(read([a, a])).toEqual(['Read `src/a.ts`']);
    expect(read([b])).toEqual(['Read `SPEC.md`']);
    const think = says({ type: 'thinking', thinking: 'A long story' });
    expect(read([a, think, b, a, uses('Bash', { command: 'ls' }), b])).toEqual([
      'Read 2 files',
      'Running `ls`',
      'Read `SPEC.md`',
    ]);
  });

  it('does not repeat a line', () => {
    const edit = uses('Edit', { file_path: '/jobs/1/work/a.ts', new_string: 'x' });
    const test = uses('Bash', { command: 'npm test' });
    expect(read([edit, edit, test, edit])).toEqual([
      'Edited `a.ts`',
      'Running `npm test`',
      'Edited `a.ts`',
    ]);
  });

  it('shows one line of a command, with paths as from the clone', () => {
    const command =
      'cd /jobs/1; cat inputs/*; cd /jobs/1/work && cat /jobs/1/work/a /jobs/1/inputs/b\nrm x';
    expect(read([uses('Bash', { command })])).toEqual([
      'Running `cd ..; cat inputs/*; cd . && cat a b`',
    ]);
    expect(read([says({ type: 'text', text: `${'word '.repeat(50)}\nmore` })])).toEqual([
      `${'word '.repeat(32).trim()}…`,
    ]);
  });

  it('says nothing of what it does not know', () => {
    const strange = [
      message({ type: 'from_the_future' }),
      message({ type: 'system', subtype: 'from_the_future' }),
      uses('StructuredOutput', { outcome: 'ok' }),
      uses('Bash', null),
      uses('Read', { path: 1 }),
      says({ type: 'text', text: ' ' }, { type: 'from_the_future' }),
    ];
    expect(read(strange)).toEqual([]);
  });
});
