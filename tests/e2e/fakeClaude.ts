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

const argument = (name: string) =>
  process.argv.find((arg) => arg.startsWith(`${name}=`))?.slice(name.length + 1);

const inputs = argument('--add-dir') ?? '';
const inInputs = (file: string) => path.join(inputs, file);
const atHome = (file: string) => path.join(process.env['HOME'] ?? '', file);

const resumed = argument('--resume');
const session_id = resumed ?? randomUUID();
/** Holds the task of the session, which it remembers when it is resumed. */
const memory = atHome(`session-${session_id}`);

/** Never ends, when the task asks for that, unless the session goes on after a break. */
const takeLong = async (ticket: string) => {
  if (!ticket.includes('Take long') || resumed !== undefined) return;
  say({ type: 'assistant', session_id, message: { content: [{ type: 'text', text: 'Hm' }] } });
  writeFileSync(atHome('started'), String(process.pid));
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

/** What the owner answered, in the message that the session goes on with. */
const answerIn = (message: string) => /^Their answer: (.+)$/m.exec(message)?.[1];

/** Asks the owner when the task says so. Leo ends the turn then, so there is no answer yet. */
const askFirst = async (ticket: string): Promise<boolean> => {
  if (!ticket.includes('Ask first')) return false;
  writeFileSync(atHome('asked'), String(process.pid));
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

const spec = async (message: string): Promise<Answer | null> => {
  need(readdirSync(inputs).join() === 'ticket.md', 'the task alone in the inputs folder');
  const ticket = readFileSync(inInputs('ticket.md'), 'utf8');
  await takeLong(ticket);
  const answer = answerIn(message);
  if (answer === undefined && (await askFirst(ticket))) return null;
  const start = resumed === undefined ? 'Make' : 'After a break, make';
  const takes = answer === undefined ? '' : ` It takes: ${answer}.`;
  writeFileSync(inInputs('SPEC.md'), `${start} \`sum\` add.${takes}\n\n${ticket}`);
  return { outcome: 'ok', summary: 'Wrote the spec' };
};

const build = (task: string, round: number): Answer => {
  need(existsSync(inInputs('SPEC.md')), 'a spec');
  if (round > 1) need(task.includes('sum.js: no semicolon'), 'the output of the failed check');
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

type Heard = {
  readonly type: string;
  readonly request_id?: string;
  readonly response?: { readonly request_id: string; readonly response?: Permission };
  readonly message?: { readonly content: string };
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

for await (const line of createInterface(process.stdin)) {
  const { type, request_id, response, message } = JSON.parse(line) as Heard;
  if (type === 'control_request') {
    say({ type: 'control_response', response: { subtype: 'success', request_id, response: {} } });
  }
  if (response !== undefined) waiting.get(response.request_id)?.(response.response);
  // Without waiting: what it asks is answered on a later line.
  if (message !== undefined) void take(message.content);
}
