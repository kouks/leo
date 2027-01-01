import { randomUUID } from 'node:crypto';
import path from 'node:path';

/** How the stand-in for Claude Code hears and speaks. */

export type Permission = { readonly behavior: string; readonly interrupt?: boolean };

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
