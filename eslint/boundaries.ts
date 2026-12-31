import { defineConfig } from 'eslint/config';

import { TS_FILES, WEB_FILES, WEB_THEME_FILES } from './files.ts';
import { layers } from './rules/layers.ts';
import { BASE_RESTRICTED_IMPORTS, BASE_SYNTAX, COLOUR_SYNTAX, WEB_SYNTAX } from './syntax.ts';

const CORE_TYPES_ONLY = {
  regex: '^@leo/core/(?!assert$)',
  allowTypeImports: true,
  message: 'Core runs on Node: the web imports its types only (`import type`), and `assert`.',
};

export const boundaries = defineConfig(
  {
    files: TS_FILES,
    plugins: { architecture: { rules: { layers } } },
    rules: { 'architecture/layers': 'error' },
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
