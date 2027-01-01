import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { invariant } from './assert';
import { loadStep, loadSteps } from './loadSteps';

const AGENT = `
id: build
name: Build
type: agent
outcomes: [ok, ask]
model: opus
instructions: { prompt: Build it. }
access:
  integrations: { linear: off, github: read-write }
  mcpServers: { browser: { command: npx, args: [playwright] } }
  commands: [git diff]
`;

const SCRIPT = `
id: checks
name: Checks
type: script
outcomes: [pass, fail]
commands: [{ name: Tests, run: npm test }]
exitCodes: { 0: pass, 3: fail }
`;

const GATE = `
id: evaluate
name: Evaluate
type: gate
outcomes: [safe, sensitive]
rules:
  sensitivePaths: { enabled: true, globs: ['**/auth/**'] }
  migrations: { enabled: false, globs: [] }
  ciWorkflows: { enabled: false, globs: [] }
  dependencies: { enabled: true }
  removedTests: { enabled: true }
  diffSize: { enabled: true, maxLines: 400 }
secondOpinion: false
`;

const ACTION = `
id: open-pr
name: Open PR
type: action
outcomes: [ok]
integration: github
action: open-pr
parameters: { draft: true }
`;

const HUMAN = `
id: your-review
name: Your review
type: human
outcomes: [approve, changes]
prompt: Approve this change?
`;

/** `text` with one thing changed, which has to be there. */
const change = (text: string, from: string, to: string) => {
  invariant(text.includes(from), `Nothing to change: ${from}`);
  return text.replace(from, to);
};

describe('loadStep', () => {
  it('reads an agent step', () => {
    expect(loadStep(AGENT)).toEqual({
      id: 'build',
      name: 'Build',
      type: 'agent',
      outcomes: ['ok', 'ask'],
      model: 'opus',
      instructions: { prompt: 'Build it.' },
      access: {
        integrations: { linear: 'off', github: 'read-write' },
        mcpServers: { browser: { command: 'npx', args: ['playwright'] } },
        commands: ['git diff'],
      },
    });
  });

  it('reads an agent step that uses a skill', () => {
    const text = change(AGENT, 'prompt: Build it.', 'skill: implement');
    expect(loadStep(text)).toMatchObject({ instructions: { skill: 'implement' } });
  });

  it('reads a script step, with and without exit codes', () => {
    const step = {
      id: 'checks',
      name: 'Checks',
      type: 'script',
      outcomes: ['pass', 'fail'],
      commands: [{ name: 'Tests', run: 'npm test' }],
    };
    expect(loadStep(SCRIPT)).toEqual({ ...step, exitCodes: { 0: 'pass', 3: 'fail' } });
    expect(loadStep(change(SCRIPT, 'exitCodes: { 0: pass, 3: fail }', ''))).toStrictEqual(step);
  });

  it('reads a gate step', () => {
    expect(loadStep(GATE)).toEqual({
      id: 'evaluate',
      name: 'Evaluate',
      type: 'gate',
      outcomes: ['safe', 'sensitive'],
      rules: {
        sensitivePaths: { enabled: true, globs: ['**/auth/**'] },
        migrations: { enabled: false, globs: [] },
        ciWorkflows: { enabled: false, globs: [] },
        dependencies: { enabled: true },
        removedTests: { enabled: true },
        diffSize: { enabled: true, maxLines: 400 },
      },
      secondOpinion: false,
    });
  });

  it('reads an action step', () => {
    expect(loadStep(ACTION)).toEqual({
      id: 'open-pr',
      name: 'Open PR',
      type: 'action',
      outcomes: ['ok'],
      integration: 'github',
      action: 'open-pr',
      parameters: { draft: true },
    });
  });

  it('reads a human step', () => {
    expect(loadStep(HUMAN)).toEqual({
      id: 'your-review',
      name: 'Your review',
      type: 'human',
      outcomes: ['approve', 'changes'],
      prompt: 'Approve this change?',
    });
  });

  it.each([
    ['an unknown type', change(HUMAN, 'type: human', 'type: you'), 'at type'],
    ['no type', change(HUMAN, 'type: human', ''), 'at type'],
    ['an id that is not a slug', change(HUMAN, 'your-review', 'Your review'), 'at id'],
    ['no name', change(HUMAN, 'name: Your review', ''), 'at name'],
    ['no outcomes', change(HUMAN, '[approve, changes]', '[]'), 'at outcomes'],
    ['a duplicate outcome', change(HUMAN, '[approve, changes]', '[a, b, a]'), 'at outcomes'],
    ['an empty outcome', change(HUMAN, 'changes', "''"), 'at outcomes[1]'],
    ['an unknown key', change(HUMAN, 'prompt:', 'promt:'), '"promt"'],
    ['no model', change(AGENT, 'model: opus', ''), 'at model'],
    ['a prompt and a skill', change(AGENT, 'Build it.', 'a, skill: b'), 'at instructions'],
    [
      'an unknown access level',
      change(AGENT, 'read-write', 'write'),
      'at access.integrations.github',
    ],
    ['an unknown access key', change(AGENT, 'commands:', 'comands:'), '"comands"'],
    ['no commands', change(SCRIPT, '{ name: Tests, run: npm test }', ''), 'at commands'],
    ['a command without a name', change(SCRIPT, 'name: Tests, ', ''), 'at commands[0].name'],
    ['two commands of one name', change(SCRIPT, '}]', '}, { name: Tests, run: ls }]'), 'Duplicate'],
    ['an exit code that is no number', change(SCRIPT, '3:', 'three:'), 'at exitCodes.three'],
    ['an exit code with no such outcome', change(SCRIPT, '3: fail', '3: flop'), 'at exitCodes'],
    ['a switch that is no boolean', change(GATE, 'false', 'no'), 'at rules.migrations.enabled'],
    [
      'a missing rule',
      change(GATE, 'removedTests: { enabled: true }', ''),
      'at rules.removedTests',
    ],
    ['a limit of zero lines', change(GATE, '400', '0'), 'at rules.diffSize.maxLines'],
    ['no integration', change(ACTION, 'integration: github', ''), 'at integration'],
    ['parameters that are a list', change(ACTION, '{ draft: true }', '[a]'), 'at parameters'],
  ])('refuses %s', (_name, text, field) => {
    expect(() => loadStep(text)).toThrow(field);
  });
});

describe('loadSteps', () => {
  const folders: string[] = [];

  const folderWith = (files: Readonly<Record<string, string>>) => {
    const folder = mkdtempSync(path.join(tmpdir(), 'leo-'));
    folders.push(folder);
    for (const [name, text] of Object.entries(files)) writeFileSync(path.join(folder, name), text);
    return folder;
  };

  afterEach(() => {
    for (const folder of folders.splice(0)) rmSync(folder, { recursive: true });
  });

  it('reads the built-in steps', () => {
    const steps = loadSteps(path.join(import.meta.dirname, '../../../steps'));
    expect(steps.map(({ id, type, outcomes }) => [id, type, ...outcomes])).toEqual([
      ['build', 'agent', 'ok'],
      ['checks', 'script', 'pass', 'fail'],
      ['evaluate', 'gate', 'safe', 'sensitive'],
      ['open-pr', 'action', 'ok'],
      ['review', 'agent', 'ok', 'changes'],
      ['spec', 'agent', 'ok'],
      ['watch-ci', 'action', 'pass', 'fail'],
      ['your-review', 'human', 'approve', 'changes'],
    ]);
  });

  it('reads only the YAML files', () => {
    const folder = folderWith({ 'checks.yaml': SCRIPT, 'README.md': '# Steps' });
    expect(loadSteps(folder).map(({ id }) => id)).toEqual(['checks']);
  });

  it('names the file and the field of a mistake', () => {
    const folder = folderWith({
      'build.yaml': AGENT,
      'checks.yaml': change(SCRIPT, 'commands:', 'comands:'),
    });
    expect(() => loadSteps(folder)).toThrow(/checks\.yaml: [^]*"comands"[^]*at commands/);
  });

  it('refuses a step whose id is not its file name', () => {
    const folder = folderWith({ 'build.yaml': AGENT, 'copy.yaml': AGENT });
    expect(() => loadSteps(folder)).toThrow(/copy\.yaml: .*"build"/);
  });
});
