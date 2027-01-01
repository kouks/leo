#!/usr/bin/env node
/**
 * Stands in for Claude Code: the Agent SDK starts it and speaks to it as to the real one. It does
 * what its step should, except that the first thing it builds fails the repository's lint.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline';

import {
  answerIn,
  argument,
  atHome,
  type Heard,
  inInputs,
  inputs,
  interject,
  listen,
  mayUse,
  need,
  resumed,
  say,
  session_id,
  spendPlan,
  waiting,
  wishIn,
} from './fakeClaudeIo.ts';

type Answer = { readonly outcome: string; readonly summary: string };

/** Holds the task of the session, which it remembers when it is resumed. */
const memory = atHome(`session-${session_id}`);

/**
 * Works until the owner says something, when the task asks for that, and returns it. Or works for
 * ever and hears nothing. A session that goes on after a break does neither.
 */
const takeLong = async (ticket: string): Promise<string> => {
  const hears = ticket.includes('Listen');
  if ((!hears && !ticket.includes('Take long')) || resumed !== undefined) return '';
  say({ type: 'assistant', session_id, message: { content: [{ type: 'text', text: 'Hm' }] } });
  writeFileSync(atHome('started'), String(process.pid));
  setInterval(() => undefined, 1000).unref();
  return hears ? listen() : new Promise(() => undefined);
};

/** Asks the owner when the task says so. Leo ends the turn then, so there is no answer yet. */
const askFirst = async (ticket: string): Promise<boolean> => {
  if (!ticket.includes('Ask first')) return false;
  writeFileSync(atHome('asked'), String(process.pid));
  const options = [
    { label: 'Numbers', description: 'Nothing else' },
    { label: 'Text too', description: 'Joins it' },
  ];
  const question = { question: 'What should sum take?', header: 'Sum', options };
  await mayUse('AskUserQuestion', { questions: [{ ...question, multiSelect: false }] });
  return true;
};

const COMMAND = ['truncate', '--size=0', 'NOTES.md'] as const;

/** Runs a command that its step may not run on its own, when the task says so. */
const runCommand = async (): Promise<boolean> => {
  if (!readFileSync(inInputs('ticket.md'), 'utf8').includes('Ask to run')) return true;
  const allowed = argument('--allowedTools') ?? '';
  const input = { command: COMMAND.join(' '), description: 'Start the notes' };
  const isAllowed = allowed.split(',').includes('Bash(truncate *)');
  if (!isAllowed && !(await mayUse('Bash', input))) return false;
  const [program, ...args] = COMMAND;
  execFileSync(program, args);
  return true;
};

const spec = async (message: string): Promise<Answer | null> => {
  need(readdirSync(inputs).join() === 'ticket.md', 'the task alone in the inputs folder');
  const ticket = readFileSync(inInputs('ticket.md'), 'utf8');
  say({ type: 'assistant', session_id, message: { content: [] } });
  spendPlan(ticket);
  const wish = wishIn(`${message}\n${await takeLong(ticket)}`);
  const answer = answerIn(message);
  if (answer === undefined && (await askFirst(ticket))) return null;
  const start = resumed === undefined ? 'Make' : 'After a break, make';
  const takes = answer === undefined ? '' : ` It takes: ${answer}.`;
  const wanted = wish === undefined ? '' : ` Also: ${wish}.`;
  writeFileSync(inInputs('SPEC.md'), `${start} \`sum\` add.${takes}${wanted}\n\n${ticket}`);
  return { outcome: 'ok', summary: 'Wrote the spec' };
};

const build = async (task: string, round: number): Promise<Answer | null> => {
  need(existsSync(inInputs('SPEC.md')), 'a spec');
  if (round > 1) need(task.includes('sum.js: no semicolon'), 'the output of the failed check');
  if (!(await runCommand())) return null;
  const end = round > 1 ? ';' : '';
  const input = { file_path: path.resolve('sum.js') };
  const content = [{ type: 'tool_use', name: 'Edit', input }];
  say({ type: 'assistant', session_id, message: { content } });
  writeFileSync('sum.js', `export const sum = (a, b) => a + b${end}\n`);
  execFileSync('git', ['add', '--all']);
  execFileSync('git', ['commit', '--quiet', '--message', `Fix sum, round ${round}`]);
  return { outcome: 'ok', summary: 'Fixed sum' };
};

/** Does what the task says. Null when it asks the owner instead. */
const work = async (task: string, message: string): Promise<Answer | null> => {
  const [, step, round] = /^Do the step "(\w+)", round (\d+)/.exec(task) ?? [];
  need(process.env['CLAUDE_CODE_OAUTH_TOKEN'] === 'sk-ant-oat01-fake', 'its token');
  need(process.env['OWNERS_SECRET'] === undefined, 'to be kept from the secrets of its owner');
  if (step === 'Spec') return spec(message);
  if (step === 'Build') return build(task, Number(round));
  const start = /started at commit (\w+)/.exec(task)?.[1] ?? '';
  const change = execFileSync('git', ['diff', start], { encoding: 'utf8' });
  need(change.includes('+export const sum = (a, b) => a + b;'), 'the change, to review it');
  return { outcome: 'ok', summary: 'Nothing to change' };
};

/** Takes one turn of the session, and says how it went. */
const take = async (message: string) => {
  const used = { inputTokens: 100, cacheCreationInputTokens: 800, outputTokens: 100 };
  const result = { type: 'result', subtype: 'success', modelUsage: { fake: used }, session_id };
  const failed = { ...result, subtype: 'error_during_execution', is_error: true };
  if (resumed === undefined) writeFileSync(memory, message);
  else if (!existsSync(memory)) {
    say({ ...failed, num_turns: 0, errors: ['No conversation found'] });
    return;
  }
  say({ type: 'system', subtype: 'init', session_id });
  try {
    const answer = await work(readFileSync(memory, 'utf8'), message);
    if (answer !== null) say({ ...result, is_error: false, structured_output: answer });
    else say({ ...failed, errors: ['Cut'] });
  } catch (error) {
    say({ ...result, is_error: true, result: (error as Error).message });
  }
};

let isAtWork = false;
for await (const line of createInterface(process.stdin)) {
  const { type, uuid = '', request_id, response, message } = JSON.parse(line) as Heard;
  if (type === 'control_request') {
    say({ type: 'control_response', response: { subtype: 'success', request_id, response: {} } });
  }
  if (response !== undefined) waiting.get(response.request_id)?.(response.response);
  if (message === undefined) continue;
  // Without waiting: what it asks, and what the owner says, comes on a later line.
  if (isAtWork) interject({ uuid, message });
  else void take(message.content);
  isAtWork = true;
}
