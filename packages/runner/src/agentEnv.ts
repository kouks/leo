import { invariant } from '@leo/core/assert';

/** What an agent gets of Leo's own environment. Anything else may be a secret of the owner's. */
const PASSED_ON = ['PATH', 'LANG'];

export type AgentEnvOptions = {
  /** Leo's own environment. */
  readonly env: NodeJS.ProcessEnv;
  /** What `claude setup-token` printed. */
  readonly token: string;
  /** The agent's home folder, so it does not use the owner's settings and logins. */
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
export const agentEnv = ({ env, token, home }: AgentEnvOptions): Record<string, string> => {
  const passedOn = PASSED_ON.flatMap((name) => {
    const value = env[name];
    return value === undefined ? [] : [[name, value] as const];
  });
  return {
    ...Object.fromEntries(passedOn),
    HOME: home,
    CLAUDE_CODE_OAUTH_TOKEN: token,
    CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1',
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
  };
};
