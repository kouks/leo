import { invariant } from '@leo/core/assert';

import { stepEnv } from './stepEnv';

export type AgentEnvOptions = {
  /** Leo's own environment. */
  readonly env: NodeJS.ProcessEnv;
  /** What `claude setup-token` printed. */
  readonly token: string;
  /** The agent's home folder. */
  readonly home: string;
};

/** Throws if Leo's own environment has an API key, which Claude would prefer to the subscription. */
export const refuseApiKey = (env: NodeJS.ProcessEnv): void => {
  invariant(
    env['ANTHROPIC_API_KEY'] === undefined,
    'ANTHROPIC_API_KEY is set. Leo runs agents on your Claude subscription, and that key bills separately. Unset it and start Leo again.',
  );
};

/** An agent's whole environment: the SDK adds nothing of Leo's to it. */
export const agentEnv = ({ env, token, home }: AgentEnvOptions): Record<string, string> => ({
  ...stepEnv(env, home),
  CLAUDE_CODE_OAUTH_TOKEN: token,
  CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1',
  CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
});
