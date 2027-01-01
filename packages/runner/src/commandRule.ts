import path from 'node:path';

/** What they do is up to what they are given, so a rule for one would allow anything. */
const ANYTHING: ReadonlySet<string> = new Set([
  ...['sh', 'bash', 'zsh', 'dash', 'fish', 'eval', 'exec', 'source', '.'],
  ...[
    'node',
    'npx',
    'deno',
    'bun',
    'bunx',
    'python',
    'python3',
    'ruby',
    'perl',
    'php',
    'awk',
    'sed',
  ],
  ...['env', 'sudo', 'su', 'doas', 'xargs', 'time', 'timeout', 'nohup', 'nice', 'watch', 'find'],
  ...['rm', 'mv', 'cp', 'dd', 'ln', 'chmod', 'chown', 'kill', 'ssh', 'scp', 'curl', 'wget'],
]);

/** The same for a subcommand, as in `pnpm exec`. */
const RUNS_ANYTHING: ReadonlySet<string> = new Set(['exec', 'dlx', 'x']);

/** Ends a command, starts another one in it, or sends what it prints elsewhere. */
const OPERATOR = /[;&|<>`$(){}\\\n]/;
const PROGRAM = /^[\w./-]+$/;
const SUBCOMMAND = /^[a-z][\w:-]*$/;

/**
 * What "Always allow" stands for after a command: its program and subcommand, as in `npm install`.
 * Null where no rule would be narrow enough.
 */
export const ruleOf = (command: string): string | null => {
  if (OPERATOR.test(command)) return null;
  const [program = '', subcommand = ''] = command.trim().split(/\s+/);
  if (!PROGRAM.test(program) || ANYTHING.has(path.basename(program))) return null;
  if (RUNS_ANYTHING.has(subcommand)) return null;
  return SUBCOMMAND.test(subcommand) ? `${program} ${subcommand}` : program;
};
