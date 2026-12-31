import path from 'node:path';

import type { Rule } from 'eslint';

/** What each package may import, besides itself. */
export const LAYERS: Readonly<Record<string, readonly string[]>> = {
  core: [],
  runner: ['core'],
  'integrations-sdk': ['core'],
  'integrations-github': ['integrations-sdk'],
  'integrations-linear': ['integrations-sdk'],
  'integrations-notion': ['integrations-sdk'],
  server: [
    'core',
    'runner',
    'integrations-sdk',
    'integrations-github',
    'integrations-linear',
    'integrations-notion',
  ],
  web: ['core'],
};

const specifierOf = (node: Rule.Node): unknown => {
  const source = 'source' in node ? node.source : undefined;
  return source !== null && source !== undefined && 'value' in source ? source.value : undefined;
};

/** `packages/core/…` is `core`, and `packages/integrations/github/…` is `integrations-github`. */
export const packageOfFile = (file: string) =>
  /(?:^|\/)packages\/(integrations\/[^/]+|[^/]+)\//
    .exec(file.replaceAll('\\', '/'))?.[1]
    ?.replace('/', '-');

const packageOfImport = (specifier: string, file: string) => {
  if (specifier.startsWith('.')) return packageOfFile(path.resolve(path.dirname(file), specifier));
  return /^@leo\/([^/]+)/.exec(specifier)?.[1];
};

type Problem = { readonly messageId: 'alias' | 'layer'; readonly data: Record<string, string> };

const findProblem = (specifier: string, file: string): Problem | undefined => {
  const from = packageOfFile(file);
  const to = packageOfImport(specifier, file);
  if (from === undefined || to === undefined) return undefined;
  if (from === to) {
    return specifier.startsWith('@leo/') ? { messageId: 'alias', data: { to } } : undefined;
  }
  if (LAYERS[from]?.includes(to) === true && !specifier.startsWith('.')) return undefined;
  return { messageId: 'layer', data: { from, to } };
};

export const layers: Rule.RuleModule = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      alias: 'Inside @leo/{{to}}, import with `@/…` or a relative path.',
      layer:
        '{{from}} may not import this from {{to}}. LAYERS in eslint/rules/layers.ts says what may.',
    },
  },
  create: (context) => {
    const check = (node: Rule.Node) => {
      const specifier = specifierOf(node);
      if (typeof specifier !== 'string') return;
      const problem = findProblem(specifier, context.filename);
      if (problem !== undefined) context.report({ node, ...problem });
    };
    return {
      ExportAllDeclaration: check,
      ExportNamedDeclaration: check,
      ImportDeclaration: check,
      ImportExpression: check,
      TSImportType: check,
    };
  },
};
