import type { GitSource } from '@leo/core/integration';

/** None of the owner's git settings, and only repositories on this machine unless `serverEnv` says so. */
const SETTINGS = {
  GIT_ALLOW_PROTOCOL: 'file',
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_NOSYSTEM: '1',
  // A repository could name a server, and how to reach it, for objects it says it lacks.
  GIT_NO_LAZY_FETCH: '1',
  LC_ALL: 'C',
};

/** For git on this computer alone. */
export const localEnv = () => ({ PATH: process.env['PATH'], ...SETTINGS });

/** Gives up once a server sends next to nothing for a minute. */
const SLOW = { 'http.lowSpeedLimit': '1000', 'http.lowSpeedTime': '60' };

/**
 * Lets git reach a server, and what asks it for credentials. That takes what the owner's computer
 * has, such as a proxy or the login of `gh`, but none of the owner's own git settings.
 */
export const serverEnv = ({ credentialHelper, env }: GitSource): NodeJS.ProcessEnv => {
  const own = Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_'));
  const settings = Object.entries({ 'credential.helper': credentialHelper, ...SLOW });
  return {
    ...Object.fromEntries(own),
    ...SETTINGS,
    // GitHub gives `https` addresses, and a test's stand-in for it folders.
    GIT_ALLOW_PROTOCOL: 'https:file',
    // Nobody is there to type a password.
    GIT_TERMINAL_PROMPT: '0',
    GIT_ASKPASS: '',
    GIT_CONFIG_COUNT: String(settings.length),
    ...Object.fromEntries(
      settings.flatMap(([key, value], index) => [
        [`GIT_CONFIG_KEY_${index}`, key],
        [`GIT_CONFIG_VALUE_${index}`, value],
      ]),
    ),
    ...env,
  };
};
