#!/usr/bin/env node
/**
 * Stands in for Claude Code: the Agent SDK starts it and speaks to it as to the real one. It does
 * what its step should, except that the first thing it builds fails the repository's lint.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline';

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

const work = async (task: string): Promise<Answer> => {
  const [, step, round] = /^Do the step "(\w+)", round (\d+)/.exec(task) ?? [];
  need(process.env['CLAUDE_CODE_OAUTH_TOKEN'] === 'sk-ant-oat01-fake', 'its token');
  need(process.env['OWNERS_SECRET'] === undefined, 'to be kept from the secrets of its owner');
  if (step === 'Spec') {
    need(readdirSync(inputs).join() === 'ticket.md', 'the task alone in the inputs folder');
    const ticket = readFileSync(inInputs('ticket.md'), 'utf8');
    await takeLong(ticket);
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
  readonly message?: { readonly content: string };
};

for await (const line of createInterface(process.stdin)) {
  const { type, request_id, message } = JSON.parse(line) as Heard;
  if (type === 'control_request') {
    say({ type: 'control_response', response: { subtype: 'success', request_id, response: {} } });
  }
  if (message === undefined) continue;
  say({ type: 'system', subtype: 'init', session_id: 'fake' });
  const used = { inputTokens: 100, cacheCreationInputTokens: 800, outputTokens: 100 };
  const result = { type: 'result', subtype: 'success', modelUsage: { fake: used } };
  try {
    say({ ...result, is_error: false, structured_output: await work(message.content) });
  } catch (error) {
    say({ ...result, is_error: true, result: (error as Error).message });
  }
}
