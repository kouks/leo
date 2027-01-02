import { execFileSync } from 'node:child_process';

import { expect, it, vi } from 'vitest';

import { localEnv, serverEnv } from './gitEnv';

const SOURCE = { url: 'https://example.com/acme', credentialHelper: '!echo username=$WHO; :' };

/** What git would send to a server. */
const credentials = (env: NodeJS.ProcessEnv) =>
  execFileSync('git', ['credential', 'fill'], {
    env,
    input: 'protocol=https\nhost=example.com\npassword=p\n\n',
    encoding: 'utf8',
    stdio: 'pipe',
  });

it('asks the helper for credentials, with what the helper needs', () => {
  expect(credentials(serverEnv({ ...SOURCE, env: { WHO: 'ada' } }))).toContain('username=ada\n');
});

it('never waits for somebody to type them', () => {
  const nobody = { ...SOURCE, credentialHelper: '!true' };
  expect(() => credentials(serverEnv(nobody))).toThrow('terminal prompts disabled');
});

it("takes what the computer has, but not what the owner's own git is told", () => {
  vi.stubEnv('HTTPS_PROXY', 'http://proxy.example');
  vi.stubEnv('GIT_SSH_COMMAND', 'touch x');
  expect(serverEnv(SOURCE)).toMatchObject({ HTTPS_PROXY: 'http://proxy.example' });
  expect(serverEnv(SOURCE)).not.toHaveProperty('GIT_SSH_COMMAND');
  expect(localEnv()).not.toHaveProperty('HTTPS_PROXY');
  vi.unstubAllEnvs();
});
