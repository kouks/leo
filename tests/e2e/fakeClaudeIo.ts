import { randomUUID } from 'node:crypto';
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

export const inputs = argument('--add-dir') ?? '';
export const inInputs = (file: string) => path.join(inputs, file);
export const atHome = (file: string) => path.join(process.env['HOME'] ?? '', file);

export const resumed = argument('--resume');
export const session_id = resumed ?? randomUUID();

/** Ends the session as Claude does when something is wrong, and so fails the job. */
export const need = (condition: boolean, what: string) => {
  if (!condition) throw new Error(`The stand-in for Claude needs ${what}`);
};

export const say = (message: Readonly<Record<string, unknown>>) => {
  process.stdout.write(`${JSON.stringify(message)}\n`);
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
