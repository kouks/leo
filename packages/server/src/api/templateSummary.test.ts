import type { Template } from '@leo/core/template';
import { afterEach, expect, it } from 'vitest';

import { FAKE_INTEGRATIONS } from '../fake/fakeIntegrations';
import { openLeo, readTemplate } from '../leo';
import { templateSummary } from './templateSummary';

const leo = openLeo(':memory:', { integrations: FAKE_INTEGRATIONS });
afterEach(() => {
  leo.db.close();
});

it('names an input after what it takes', () => {
  const inputs: Template['inputs'] = {
    repo: { type: 'github.repository' },
    repos: { type: 'github.repository', many: true },
    gone: { type: 'figma.frame' },
  };
  const template = { ...readTemplate('implement-feature'), inputs };
  expect(templateSummary(template, leo).inputs.map(({ label }) => label)).toEqual([
    'GitHub repository',
    'GitHub repositories',
    'figma.frame',
  ]);
});
