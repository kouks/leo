import { defineConfig } from 'eslint/config';

import {
  FIXTURE_FILES,
  SERVER_FILES,
  TEST_FILES,
  TS_FILES,
  WEB_FILES,
  WEB_THEME_FILES,
} from './files.ts';
import { layers } from './rules/layers.ts';
import { BASE_RESTRICTED_IMPORTS, BASE_SYNTAX, COLOUR_SYNTAX, WEB_SYNTAX } from './syntax.ts';

const CORE_TYPES_ONLY = {
  regex: '^@leo/core/(?!assert$)',
  allowTypeImports: true,
  message: 'Core runs on Node: the web imports its types only (`import type`), and `assert`.',
};

/** An agent can change what git does in a job's clone, so Leo never runs git in one. */
const NO_PROCESSES = {
  regex: '^(node:)?child_process$',
  message: 'Only git/mirror.ts starts processes in the server, and never in a clone.',
};

export const boundaries = defineConfig(
  {
    files: TS_FILES,
    plugins: { architecture: { rules: { layers } } },
    rules: { 'architecture/layers': 'error' },
  },
  {
    files: SERVER_FILES,
    ignores: ['packages/server/src/git/mirror.ts', ...TEST_FILES, ...FIXTURE_FILES],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        { patterns: [...BASE_RESTRICTED_IMPORTS, NO_PROCESSES] },
      ],
    },
  },
  {
    files: WEB_FILES,
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        { patterns: [...BASE_RESTRICTED_IMPORTS, CORE_TYPES_ONLY] },
      ],
      'no-restricted-syntax': ['error', ...BASE_SYNTAX, ...WEB_SYNTAX, ...COLOUR_SYNTAX],
    },
  },
  {
    files: WEB_THEME_FILES,
    rules: { 'no-restricted-syntax': ['error', ...BASE_SYNTAX, ...WEB_SYNTAX] },
  },
);
