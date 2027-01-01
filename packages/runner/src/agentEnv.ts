import { stepEnv } from './stepEnv';

export type AgentEnvOptions = {
  /** Leo's own environment. */
  readonly env: NodeJS.ProcessEnv;
  /** What `claude setup-token` printed. */
  readonly token: string;
  /** The agent's home folder. */
  readonly home: string;
};

const API_KEY_PROBLEM =
  'ANTHROPIC_API_KEY is set. Leo runs agents on your Claude subscription, and that key bills separately. Unset it and start Leo again.';

/**
 * Throws if Leo's own environment has an API key, which Claude would prefer to the subscription.
 * The message is for the owner, under the code `ERR_API_KEY`.
 */
export const refuseApiKey = (env: NodeJS.ProcessEnv): void => {
  if (env['ANTHROPIC_API_KEY'] === undefined) return;
  throw Object.assign(new Error(API_KEY_PROBLEM), { code: 'ERR_API_KEY' });
};

/** An agent's whole environment: the SDK adds nothing of Leo's to it. */
export const agentEnv = ({ env, token, home }: AgentEnvOptions): Record<string, string> => ({
  ...stepEnv(env, home),
  CLAUDE_CODE_OAUTH_TOKEN: token,
  CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1',
  CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
});
