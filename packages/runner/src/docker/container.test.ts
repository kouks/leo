import { expect, it } from 'vitest';

import { runArgs } from './container';

const CONTAINER = {
  image: 'leo-agent',
  labels: { 'leo.home': '/home/owner/.leo', 'leo.job': '7' },
  network: 'agents',
  env: { HTTPS_PROXY: 'http://proxy' },
  volumes: { 'leo-7': '/work', 'leo-7-claude': '/claude' },
};

it('gives a program its volumes and its limits, and nothing of this computer', () => {
  const env = { CLAUDE_CODE_OAUTH_TOKEN: 'secret', CLAUDE_CONFIG_DIR: '/claude', DEBUG: undefined };
  const program = { command: 'claude', args: ['--verbose', '-p'], cwd: '/work', env };
  // All of it, so that whoever adds a mount or a right has to say so here.
  expect(runArgs('leo-1', CONTAINER, program)).toEqual([
    ...['run', '--interactive', '--rm', '--init', '--name', 'leo-1', '--pull', 'never'],
    ...['--cap-drop', 'ALL', '--security-opt', 'no-new-privileges'],
    ...['--memory', '4g', '--pids-limit', '600', '--network', 'agents'],
    ...['--label', 'leo.home=/home/owner/.leo', '--label', 'leo.job=7'],
    ...['--mount', 'type=volume,source=leo-7,target=/work'],
    ...['--mount', 'type=volume,source=leo-7-claude,target=/claude'],
    ...['--workdir', '/work', '--env', 'HTTPS_PROXY=http://proxy'],
    // Only the names: every user of this computer can read the arguments of a process.
    ...['--env', 'CLAUDE_CODE_OAUTH_TOKEN', '--env', 'CLAUDE_CONFIG_DIR'],
    ...['leo-agent', 'claude', '--verbose', '-p'],
  ]);
});
