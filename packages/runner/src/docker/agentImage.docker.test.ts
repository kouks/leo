import { execFileSync } from 'node:child_process';

import { expect, it } from 'vitest';

/** Runs a shell command in the agent image, with no more rights than an agent has. */
const inImage = (command: string): string => {
  const rights = ['--cap-drop', 'ALL', '--security-opt', 'no-new-privileges', '--network', 'none'];
  const args = ['run', '--rm', ...rights, 'leo-agent', 'sh', '-c', command];
  return execFileSync('docker', args, { encoding: 'utf8' }).trim();
};

it('runs Claude Code as a user without rights', () => {
  expect(inImage('claude --version')).toMatch(/^\d+\.\d+\.\d+ \(Claude Code\)$/);
  expect(inImage('id -u; id -g')).toBe('1000\n1000');
});

it('has the tools that the steps use, and a place for the job and its sessions', () => {
  expect(inImage('which git rg node npm').split('\n')).toHaveLength(4);
  expect(inImage('touch /work/a /claude/b && ls /work /claude')).toBe('/claude:\nb\n\n/work:\na');
});

it('has no way to Docker or to another machine, and no secrets', () => {
  expect(inImage('which docker ssh curl wget; true')).toBe('');
  expect(inImage('ls -d ~/.ssh ~/.docker ~/.claude* 2>/dev/null; true')).toBe('');
  const names = inImage('env | cut -d= -f1 | sort').split('\n');
  expect(names.filter((name) => /token|key|secret|password/i.test(name))).toEqual([]);
});
