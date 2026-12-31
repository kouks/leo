import { describe, expect, it } from 'vitest';

import type { Banned } from './lintVirtual.ts';
import { lintVirtual, typeFrom, valueFrom } from './lintVirtual.ts';

const CORE = 'packages/core/src/virtual.ts';
const RUNNER = 'packages/runner/src/virtual.ts';
const SDK = 'packages/integrations/sdk/src/virtual.ts';
const GITHUB = 'packages/integrations/github/src/virtual.ts';
const SERVER = 'packages/server/src/virtual.ts';
const WEB = 'packages/web/src/lib/virtual.ts';
const WEB_VIEW = 'packages/web/src/Foo/Foo.tsx';
const WEB_THEME = 'packages/web/src/theme/colours.ts';

const SYNTAX = 'no-restricted-syntax';
const IMPORTS = '@typescript-eslint/no-restricted-imports';
const LAYERS = 'architecture/layers';
const NAME = 'check-file/filename-naming-convention';
const FOLDER = 'check-file/folder-match-with-fex';

const LAZY_RUNNER = "export const a = import('@leo/runner/a');";
const INVALID = 'export const Foo = () => <input isInvalid={false} />;';

const BANNED: readonly Banned[] = [
  ['core importing runner', CORE, valueFrom('@leo/runner/a'), LAYERS],
  ['core importing runner types', CORE, typeFrom('@leo/runner/a'), LAYERS],
  ['core re-exporting a runner type', CORE, "export type { A } from '@leo/runner/a';", LAYERS],
  ['core loading runner lazily', CORE, LAZY_RUNNER, LAYERS],
  ['core naming a runner type inline', CORE, "export type A = import('@leo/runner/a').A;", LAYERS],
  ['core importing the integration sdk', CORE, valueFrom('@leo/integrations-sdk/a'), LAYERS],
  ['runner importing an integration', RUNNER, valueFrom('@leo/integrations-github/a'), LAYERS],
  ['the sdk importing an integration', SDK, valueFrom('@leo/integrations-github/a'), LAYERS],
  ['an integration importing core', GITHUB, valueFrom('@leo/core/a'), LAYERS],
  ['an integration importing another', GITHUB, valueFrom('@leo/integrations-linear/a'), LAYERS],
  ['web importing server', WEB, valueFrom('@leo/server/a'), LAYERS],
  ['a relative path into a package', 'packages/core/a.config.ts', valueFrom('../web/a'), LAYERS],
  [
    'a relative path into an integration',
    'packages/integrations/github/a.config.ts',
    valueFrom('../sdk/a'),
    LAYERS,
  ],
  ['a package importing itself by name', CORE, valueFrom('@leo/core/a'), LAYERS],
  ['an integration importing itself', GITHUB, valueFrom('@leo/integrations-github/a'), LAYERS],

  ['the web running core', WEB, valueFrom('@leo/core/engine'), IMPORTS],
  ['two levels up in the web', WEB, valueFrom('../../a'), IMPORTS],
  ['an enum in the web', WEB, 'export enum A { B }', SYNTAX],
  ['an enum in the theme', WEB_THEME, 'export enum A { B }', SYNTAX],

  ['a hex colour', WEB, "export const a = '#ff0000';", SYNTAX],
  ['a short hex colour', WEB, "export const a = '#f00';", SYNTAX],
  ['rgb()', WEB, "export const a = 'rgb(0 0 0)';", SYNTAX],
  ['hsl() in a template', WEB, 'export const f = (h: number) => `hsl(${h} 50% 50%)`;', SYNTAX],
  ['isInvalid={false}', WEB_VIEW, INVALID, SYNTAX],

  ['an index file', 'packages/core/src/index.ts', 'export const a = 1;', 'check-file/no-index'],
  ['a camelCase .tsx', 'packages/web/src/Foo/foo.tsx', 'export const Foo = () => null;', NAME],
  ['a PascalCase .ts', 'packages/core/src/Foo.ts', 'export const a = 1;', NAME],
  ['a kebab-case .ts', 'packages/core/src/foo-bar.ts', 'export const a = 1;', NAME],
  ['a camelCase hooks file', 'packages/web/src/Foo/foo.hooks.ts', 'export const a = 1;', NAME],
  ['a camelCase style file', 'packages/web/src/Foo/foo.css.ts', 'export const a = 1;', NAME],
  ['a PascalCase shared style', 'packages/web/src/theme/Base.css.ts', 'export const a = 1;', NAME],
  ['hooks outside a component', 'packages/web/src/lib/Foo.hooks.ts', 'export const a = 1;', FOLDER],
  [
    'a story outside a component',
    'packages/web/src/lib/Foo.stories.tsx',
    'export const A = {};',
    FOLDER,
  ],
];

describe('banned across boundaries', () => {
  it.each(BANNED)('%s', async (...[, file, code, rule]) => {
    expect(await lintVirtual(file, code)).toContain(rule);
  });
});

describe('well-formed code', () => {
  it.each([
    ['runner importing core', RUNNER, valueFrom('@leo/core/assert')],
    ['the sdk importing core', SDK, valueFrom('@leo/core/assert')],
    ['an integration importing the sdk', GITHUB, valueFrom('@leo/integrations-sdk/a')],
    ['server importing an integration', SERVER, valueFrom('@leo/integrations-github/a')],
    ['the web importing core types', WEB, typeFrom('@leo/core/job')],
    ['the web importing assert', WEB, valueFrom('@leo/core/assert', 'must')],
    ['a colour in the theme', WEB_THEME, "export const a = '#ff0000';"],
    ['a fragment link', WEB, "export const a = '#activity';"],
    ['a component', WEB_VIEW, 'export const Foo = () => <p>Foo</p>;'],
    ['its hook', 'packages/web/src/Foo/Foo.hooks.ts', 'export const useFoo = () => 1;'],
    ['its styles', 'packages/web/src/Foo/Foo.css.ts', 'export const root = 1;'],
    ['shared styles', 'packages/web/src/theme/base.css.ts', 'export const root = 1;'],
    ['its test', 'packages/web/src/Foo/Foo.test.tsx', 'export const a = 1;'],
    ['a camelCase module', 'packages/core/src/engine/nextStep.ts', 'export const a = 1;'],
  ])('%s passes', async (_name, file, code) => {
    expect(await lintVirtual(file, code)).toEqual([]);
  });
});
