import { expect, it } from 'vitest';

import { runArgs } from './container';

const CONTAINER = {
  image: 'leo-agent',
  labels: { 'leo.home': '/home/owner/.leo', 'leo.job': '7' },
  mounts: { '/jobs/7/work': '/work', '/jobs/7/home': '/claude' },
};

it('gives a program its folders and its limits, and nothing else of this computer', () => {
  const env = { CLAUDE_CODE_OAUTH_TOKEN: 'secret', CLAUDE_CONFIG_DIR: '/claude', DEBUG: undefined };
  const program = { command: 'claude', args: ['--verbose', '-p'], cwd: '/work', env };
  const user = `${process.getuid?.()}:${process.getgid?.()}`;
  // All of it, so that whoever adds a mount or a right has to say so here.
  expect(runArgs('leo-1', CONTAINER, program)).toEqual([
    ...['run', '--interactive', '--rm', '--init', '--name', 'leo-1', '--pull', 'never'],
    ...['--user', user, '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges'],
    ...['--memory', '4g', '--pids-limit', '600'],
    ...['--label', 'leo.home=/home/owner/.leo', '--label', 'leo.job=7'],
    ...['--mount', 'type=bind,source=/jobs/7/work,target=/work'],
    ...['--mount', 'type=bind,source=/jobs/7/home,target=/claude'],
    ...['--workdir', '/work'],
    // Only the names: every user of this computer can read the arguments of a process.
    ...['--env', 'CLAUDE_CODE_OAUTH_TOKEN', '--env', 'CLAUDE_CONFIG_DIR'],
    ...['leo-agent', 'claude', '--verbose', '-p'],
  ]);
});
