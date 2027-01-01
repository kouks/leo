#!/usr/bin/env node
/**
 * Stands in for Claude Code: the Agent SDK starts it and speaks to it as to the real one. It does
 * what its step should, except that the first thing it builds fails the repository's lint.
 */
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline';

type Permission = { readonly behavior: string; readonly interrupt?: boolean };
type Answer = { readonly outcome: string; readonly summary: string };

const inputs = process.argv.find((arg) => arg.startsWith('--add-dir='))?.split('=')[1] ?? '';
const inInputs = (file: string) => path.join(inputs, file);

/** Never ends the first time, when the task asks for that. */
const takeLong = async (ticket: string) => {
  const mark = path.join(process.env['HOME'] ?? '', 'started');
  if (!ticket.includes('Take long') || existsSync(mark)) return;
  writeFileSync(mark, String(process.pid));
  setInterval(() => undefined, 1000);
  await new Promise(() => undefined);
};

/** Ends the session as Claude does when something is wrong, and so fails the job. */
const need = (condition: boolean, what: string) => {
  if (!condition) throw new Error(`The stand-in for Claude needs ${what}`);
};

const say = (message: Readonly<Record<string, unknown>>) => {
  process.stdout.write(`${JSON.stringify(message)}\n`);
};

/** What Claude Code waits for, by the id of its request. */
const waiting = new Map<string, (answer: Permission | undefined) => void>();

/** Asks the owner when the task says so. Leo ends the turn then, so there is no answer yet. */
const askFirst = async (ticket: string): Promise<boolean> => {
  if (!ticket.includes('Ask first')) return false;
  writeFileSync(path.join(process.env['HOME'] ?? '', 'asked'), String(process.pid));
  const { promise, resolve } = Promise.withResolvers<Permission | undefined>();
  waiting.set('ask', resolve);
  const options = [
    { label: 'Numbers', description: 'Nothing else' },
    { label: 'Text too', description: 'Joins it' },
  ];
  const question = { question: 'What should sum take?', header: 'Sum', options };
  const input = { questions: [{ ...question, multiSelect: false }] };
  const request = {
    subtype: 'can_use_tool',
    tool_name: 'AskUserQuestion',
    tool_use_id: '1',
    input,
  };
  say({ type: 'control_request', request_id: 'ask', request });
  need((await promise)?.interrupt === true, 'its turn to end once it asks');
  return true;
};

const build = (task: string, round: number): Answer => {
  need(existsSync(inInputs('SPEC.md')), 'a spec');
  if (round > 1) need(task.includes('sum.js: no semicolon'), 'the output of the failed check');
  const end = round > 1 ? ';' : '';
  const input = { file_path: path.resolve('sum.js') };
  say({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Edit', input }] } });
  writeFileSync('sum.js', `export const sum = (a, b) => a + b${end}\n`);
  execFileSync('git', ['add', '--all']);
  execFileSync('git', ['commit', '--quiet', '--message', `Fix sum, round ${round}`]);
  return { outcome: 'ok', summary: 'Fixed sum' };
};

/** Does what the task says. Null when it asks the owner instead. */
const work = async (task: string): Promise<Answer | null> => {
  const [, step, round] = /^Do the step "(\w+)", round (\d+)/.exec(task) ?? [];
  need(process.env['CLAUDE_CODE_OAUTH_TOKEN'] === 'sk-ant-oat01-fake', 'its token');
  need(process.env['OWNERS_SECRET'] === undefined, 'to be kept from the secrets of its owner');
  if (step === 'Spec') {
    need(readdirSync(inputs).join() === 'ticket.md', 'the task alone in the inputs folder');
    const ticket = readFileSync(inInputs('ticket.md'), 'utf8');
    await takeLong(ticket);
    if (await askFirst(ticket)) return null;
    writeFileSync(inInputs('SPEC.md'), `Make \`sum\` add.\n\n${ticket}`);
    return { outcome: 'ok', summary: 'Wrote the spec' };
  }
  if (step === 'Build') return build(task, Number(round));
  const start = /started at commit (\w+)/.exec(task)?.[1] ?? '';
  const change = execFileSync('git', ['diff', start], { encoding: 'utf8' });
  need(change.includes('+export const sum = (a, b) => a + b;'), 'the change, to review it');
  return { outcome: 'ok', summary: 'Nothing to change' };
};

type Heard = {
  readonly type: string;
  readonly request_id?: string;
  readonly response?: { readonly request_id: string; readonly response?: Permission };
  readonly message?: { readonly content: string };
};

const SESSION = { session_id: randomUUID() };

/** Takes one turn of the session, and says how it went. */
const take = async (task: string) => {
  say({ type: 'system', subtype: 'init', ...SESSION });
  const used = { inputTokens: 100, cacheCreationInputTokens: 800, outputTokens: 100 };
  const result = { type: 'result', subtype: 'success', modelUsage: { fake: used }, ...SESSION };
  try {
    const answer = await work(task);
    if (answer !== null) say({ ...result, is_error: false, structured_output: answer });
    else say({ ...result, subtype: 'error_during_execution', is_error: true, errors: ['Cut'] });
  } catch (error) {
    say({ ...result, is_error: true, result: (error as Error).message });
  }
};

for await (const line of createInterface(process.stdin)) {
  const { type, request_id, response, message } = JSON.parse(line) as Heard;
  if (type === 'control_request') {
    say({ type: 'control_response', response: { subtype: 'success', request_id, response: {} } });
  }
  if (response !== undefined) waiting.get(response.request_id)?.(response.response);
  // Without waiting: what it asks is answered on a later line.
  if (message !== undefined) void take(message.content);
}
