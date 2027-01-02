import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import type { IntegrationContext } from '@leo/integrations-sdk/defineIntegration';
import type { z } from 'zod';

const run = promisify(execFile);

const MAX_OUTPUT = 10_000_000;
/** What `gh` exits with when nobody is signed in. */
const SIGNED_OUT = 4;

type GhError = Error & { readonly code?: unknown; readonly stderr?: string };

const problemOf = ({ code, stderr = '', message }: GhError): string => {
  if (code === 'ENOENT') return 'The GitHub CLI is not installed. Get it at https://cli.github.com';
  if (code === SIGNED_OUT)
    return 'GitHub wants you to sign in: run `gh auth login`, or save a token';
  return stderr.trim() === '' ? message : stderr.trim();
};

/** The owner's own login, unless there is a token. It is never in the arguments, which others can read. */
const envOf = ({ config: { token } }: IntegrationContext): NodeJS.ProcessEnv => ({
  ...process.env,
  GH_PROMPT_DISABLED: '1',
  GH_NO_UPDATE_NOTIFIER: '1',
  ...(typeof token === 'string' && { GH_TOKEN: token }),
});

/**
 * Every call to the GitHub CLI goes through here. Its arguments are a list, and no shell reads them.
 * Returns what it prints.
 */
export const gh = async (
  context: IntegrationContext,
  args: readonly string[],
  input = '',
): Promise<string> => {
  const options = { env: envOf(context), signal: context.signal, maxBuffer: MAX_OUTPUT };
  try {
    const running = run('gh', args, options);
    // It may be gone before it has read all of it.
    running.child.stdin?.on('error', () => undefined).end(input);
    return (await running).stdout;
  } catch (error) {
    throw new Error(problemOf(error as GhError), { cause: error });
  }
};

/** Asks `gh` for the fields of a schema. */
export const fieldsOf = (schema: z.ZodObject): readonly string[] => [
  '--json',
  Object.keys(schema.shape).join(),
];

/** One thing on GitHub. Null if there is none, or GitHub does not show it to the owner. */
export const view = async <Shape extends z.ZodRawShape>(
  context: IntegrationContext,
  schema: z.ZodObject<Shape>,
  args: readonly string[],
): Promise<z.output<z.ZodObject<Shape>> | null> => {
  try {
    return schema.parse(JSON.parse(await gh(context, [...args, ...fieldsOf(schema)])));
  } catch (error) {
    if ((error as Error).message.includes('Could not resolve to a')) return null;
    throw error;
  }
};
