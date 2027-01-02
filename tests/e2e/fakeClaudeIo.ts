import { randomUUID } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

/** How the stand-in for Claude Code hears and speaks. */

export type Permission = { readonly behavior: string; readonly interrupt?: boolean };

/** A line from Leo. */
export type Heard = {
  readonly type: string;
  readonly request_id?: string;
  readonly response?: { readonly request_id: string; readonly response?: Permission };
  readonly uuid?: string;
  readonly message?: { readonly content: string };
};

export const argument = (name: string) =>
  process.argv.find((arg) => arg.startsWith(`${name}=`))?.slice(name.length + 1);

const inputs = argument('--add-dir') ?? '';
export const inInputs = (file: string) => path.join(inputs, file);
/** Where it keeps what outlasts it: the folder of its sessions in a container, or its own home. */
const home = process.env['CLAUDE_CONFIG_DIR'] ?? process.env['HOME'] ?? '';
export const atHome = (file: string) => path.join(home, file);

export const resumed = argument('--resume');
export const session_id = resumed ?? randomUUID();

/** Ends the session as Claude does when something is wrong, and so fails the job. */
export const need = (condition: boolean, what: string) => {
  if (!condition) throw new Error(`The stand-in for Claude needs ${what}`);
};

/** It gets its own token, and nothing else that its owner would not show it. */
export const needNoSecrets = (task: string) => {
  need(process.env['CLAUDE_CODE_OAUTH_TOKEN'] === 'sk-ant-oat01-fake', 'its token');
  need(process.env['OWNERS_SECRET'] === undefined, 'to be kept from the secrets of its owner');
  const given = JSON.stringify([process.env, process.argv, task]);
  need(!/lin_api_|ntn_|ghp_/.test(given), 'to be kept from the keys of the integrations');
};

/** All that the job was given, which is everything in the inputs folder but the spec. */
export const readGiven = (): string => {
  const files = readdirSync(inputs).filter((file) => file !== 'SPEC.md');
  const isKnown = files.every((file) => /^(?:ticket|docs-\d|repo|notes)\.md$/.test(file));
  need(isKnown && files.includes('ticket.md'), 'what the job was given, and no other files');
  return files.map((file) => readFileSync(inInputs(file), 'utf8')).join('\n');
};

export const say = (message: Readonly<Record<string, unknown>>) => {
  process.stdout.write(`${JSON.stringify(message)}\n`);
};

const HOUR_S = 3600;

/**
 * Finds nothing left of its owner's plan when the task says "Run out for 9 seconds", and ends its
 * turn with Claude Code's words for it. Once the limit has reset, it finds a new one.
 */
export const spendPlan = (ticket: string) => {
  const [, seconds] = /Run out for (\d+) seconds/.exec(ticket) ?? [];
  if (seconds === undefined) return;
  const now = Math.ceil(Date.now() / 1000);
  const mark = atHome('ran-out');
  if (!existsSync(mark)) writeFileSync(mark, String(now + Number(seconds)));
  const reset = Number(readFileSync(mark, 'utf8'));
  const isOut = now < reset;
  const resetsAt = isOut ? reset : now + HOUR_S;
  const rate_limit_info = {
    status: isOut ? 'rejected' : 'allowed',
    rateLimitType: 'five_hour',
    resetsAt,
    unifiedWindows: { five_hour: { utilization: isOut ? 1 : 0.01, resetsAt } },
  };
  say({ type: 'rate_limit_event', session_id, rate_limit_info });
  if (!isOut) return;
  const text = "You've hit your 5-hour limit";
  const content = [{ type: 'text', text }];
  say({ type: 'assistant', session_id, error: 'rate_limit', message: { content } });
  throw new Error(text);
};

type UserMessage = { readonly uuid: string; readonly message: { readonly content: string } };

const spoken = Promise.withResolvers<UserMessage>();

/** What the owner says while the session works. */
export const interject = spoken.resolve;

/** Reads what the owner says, which may take a while to come, and tells that it has. */
export const listen = async (): Promise<string> => {
  const said = await spoken.promise;
  say({ ...said, type: 'user', session_id, isReplay: true });
  return said.message.content;
};

/** What Claude Code waits for, by the id of its request. */
export const waiting = new Map<string, (answer: Permission | undefined) => void>();

/** Asks whether it may use a tool. If not, Leo ended its turn to ask the owner. */
export const mayUse = async (tool_name: string, input: object): Promise<boolean> => {
  const { promise, resolve } = Promise.withResolvers<Permission | undefined>();
  waiting.set('ask', resolve);
  const request = { subtype: 'can_use_tool', tool_name, tool_use_id: '1', input };
  say({ type: 'control_request', request_id: 'ask', request });
  const answer = await promise;
  if (answer?.behavior === 'allow') return true;
  need(answer?.interrupt === true, 'its turn to end once it asks');
  return false;
};

/** What the owner answered, in the message that the session goes on with. */
export const answerIn = (message: string) => /^Their answer: (.+)$/m.exec(message)?.[1];

/** What the owner said of their own accord. */
export const wishIn = (message: string) => /^The owner says:\n(.+)$/m.exec(message)?.[1];

/** What the owner told the agent that wrote the spec has to get to the others too. */
export const needOwnersWord = (task: string) => {
  need(existsSync(inInputs('SPEC.md')), 'a spec');
  const written = readFileSync(inInputs('SPEC.md'), 'utf8');
  const wanted = (name: string) =>
    new RegExp(`${name}: (.+?)\\.(?: Also:|$)`, 'm').exec(written)?.[1];
  need(wishIn(task) === wanted('Also'), 'what its owner said before');
  need(answerIn(task) === wanted('It takes'), 'what its owner answered before');
};
