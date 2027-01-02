import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { packageOfFile } from '#eslint/rules/layers.ts';

import { checkFolder, checkHooks, checkView } from './components.ts';
import { checkPackage } from './packages.ts';
import { filesIn, readJson, readText } from './repo.ts';

type Manifest = {
  readonly name: string;
  readonly dependencies?: Readonly<Record<string, string>>;
  readonly devDependencies?: Readonly<Record<string, string>>;
  readonly devEngines?: { readonly runtime: { readonly version: string } };
};

const AGENT_IMAGE = 'docker/agent/Dockerfile';

type TsConfig = { readonly references?: readonly { readonly path: string }[] };

const packages = filesIn('packages/{*,integrations/*}/package.json').map((file) => ({
  folder: path.dirname(file),
  name: packageOfFile(file) ?? '',
}));

/** A component is a PascalCase folder of the web. */
const components = filesIn('packages/web/src/**/[A-Z]*/').map((folder) => ({
  folder,
  name: path.basename(folder),
  entries: filesIn(`${folder}/*`).map((entry) => path.basename(entry)),
}));

const manifestOf = (file: string) => readJson(file) as Manifest;

const dependenciesOf = (folder: string) => {
  const { dependencies, devDependencies } = manifestOf(`${folder}/package.json`);
  return Object.keys({ ...dependencies, ...devDependencies })
    .filter((dependency) => dependency.startsWith('@leo/'))
    .map((dependency) => dependency.slice('@leo/'.length));
};

const referencesOf = (folder: string) =>
  filesIn(`${folder}/tsconfig*.json`)
    .flatMap((file) => (readJson(file) as TsConfig).references ?? [])
    .filter((reference) => reference.path.startsWith('../'))
    .map((reference) => packageOfFile(`${path.join(folder, reference.path)}/`) ?? reference.path);

describe('packages', () => {
  it('are found', () => {
    expect(packages.map(({ name }) => name)).toEqual(
      expect.arrayContaining(['core', 'integrations-sdk', 'web']),
    );
  });

  it.each(packages)('$name is named after its folder', ({ folder, name }) => {
    expect(manifestOf(`${folder}/package.json`).name).toBe(`@leo/${name}`);
  });

  it.each(packages)('$name depends only on what its layer may import', ({ folder, name }) => {
    expect(checkPackage(name, [...dependenciesOf(folder), ...referencesOf(folder)])).toEqual([]);
  });
});

describe('components', () => {
  it('are found', () => {
    expect(components.map(({ name }) => name)).toContain('App');
  });

  it.each(components)('$folder follows the component rules', ({ folder, name, entries }) => {
    const read = (file: string) => readText(`${folder}/${file}`);
    const hooks = `${name}.hooks.ts`;
    expect([
      ...checkFolder(name, entries),
      ...checkView(name, read(`${name}.tsx`)),
      ...(entries.includes(hooks) ? checkHooks(name, read(hooks)) : []),
    ]).toEqual([]);
  });

  it('hold every .tsx file of the web', () => {
    const folders = new Set(components.map(({ folder }) => path.normalize(folder)));
    const strays = filesIn('packages/web/src/**/*.tsx').filter(
      (file) => !folders.has(path.dirname(file)),
    );
    expect(strays).toEqual([]);
  });
});

describe('the toolchain', () => {
  it('pins one Node version', () => {
    const { devEngines } = manifestOf('package.json');
    expect(readText('.nvmrc').trim()).toBe(devEngines?.runtime.version);
    expect(readText(AGENT_IMAGE)).toContain(`FROM node:${devEngines?.runtime.version}-`);
  });

  it('has the Claude Code in the agent image that the Agent SDK expects', () => {
    const sdk = readJson(
      'packages/runner/node_modules/@anthropic-ai/claude-agent-sdk/package.json',
    ) as { readonly claudeCodeVersion: string };
    expect(readText(AGENT_IMAGE)).toContain(`claude-code@${sdk.claudeCodeVersion} `);
  });
});
