import type { TemplateInputSummary, TemplateSummary } from '@leo/core/api';
import type { FoundInput } from '@leo/core/integration';

import type { NewJobActions } from './newJobActions';

/** What a new job can be given, for stories and tests. */

const inputOf = (
  type: string,
  label: string,
  more: Partial<TemplateInputSummary> = {},
): TemplateInputSummary => ({
  ...{ name: 'ticket', type, label },
  ...{ isRequired: false, isMany: false, isTyped: false },
  ...more,
});

export const TICKET_INPUT = inputOf('linear.ticket', 'Linear ticket', {
  isRequired: true,
  isTyped: true,
});
export const PAGES_INPUT = inputOf('notion.page', 'Notion pages', { name: 'docs', isMany: true });
export const REPOSITORY_INPUT = inputOf('github.repository', 'GitHub repository', {
  name: 'repo',
  isRequired: true,
});
export const PROJECT_INPUT = inputOf('linear.project', 'Linear project', {
  name: 'project',
  isRequired: true,
});

/** A second template, which shares its pages with `TEMPLATE`. */
export const PLANNING: TemplateSummary = {
  name: 'plan-project',
  title: 'Plan a project',
  steps: [
    { key: 'draft', name: 'Draft', type: 'agent', about: 'Opus' },
    { key: 'your_review', name: 'Your review', type: 'human' },
    { key: 'tickets', name: 'Create tickets', type: 'action', about: 'linear' },
  ],
  inputs: [PROJECT_INPUT, PAGES_INPUT],
  maxRounds: 5,
};

const found = (ref: string, title = ref): FoundInput => ({ ref, title });

export const TICKET = found('LIN-482', 'CSV export');
export const PAGES = [found('1', 'Export guidelines'), found('2', 'Data model')];
export const REPOSITORIES = [found('acme/web'), found('acme/api')];

const FOUND: Readonly<Record<string, readonly FoundInput[]>> = {
  'linear.ticket': [TICKET, found('LIN-490', 'Search bug')],
  'notion.page': PAGES,
  'github.repository': REPOSITORIES,
};

/** A Leo that knows these, has nobody waiting, and starts every job as the 15th. */
export const NEW_JOB: NewJobActions = {
  find: (type, ref) => {
    const value = FOUND[type]?.find((each) => each.ref === ref);
    return Promise.resolve(
      value === undefined
        ? { value: null, problem: { error: `Linear has no ticket "${ref}"` } }
        : { value, problem: null },
    );
  },
  search: (type, words) => {
    const fits = ({ title }: FoundInput) => title.toLowerCase().includes(words.toLowerCase());
    return Promise.resolve({ value: (FOUND[type] ?? []).filter(fits), problem: null });
  },
  ahead: () => Promise.resolve(0),
  start: () => Promise.resolve({ value: { id: '15' }, problem: null }),
};
