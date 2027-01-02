import type { TemplateInputSummary, TemplateSummary } from '@leo/core/api';
import type { StepLibrary } from '@leo/core/stepLibrary';
import type { Template, TemplateInput } from '@leo/core/template';

import type { Registry } from '../integrations/registry';
import { readTemplate, templateNames } from '../leo';
import { stepOf } from './jobSummary';

type Known = {
  readonly steps: Pick<StepLibrary, 'resolveStep'>;
  readonly integrations: Pick<Registry, 'inputTypes'>;
};

/** "Repositories" */
const pluralOf = (word: string): string => `${word.replace(/y$/, 'ie')}s`;

const inputsWith =
  (types: ReturnType<Registry['inputTypes']>) =>
  ([name, input]: readonly [string, TemplateInput]): TemplateInputSummary => {
    const { type, required: isRequired = false, many: isMany = false } = input;
    const known = types[type];
    const label = known === undefined ? type : `${known.integration} ${known.name.toLowerCase()}`;
    return {
      name,
      type,
      label: isMany ? pluralOf(label) : label,
      isRequired,
      isMany,
      isTyped: known?.isTyped ?? false,
    };
  };

export const templateSummary = (
  { name, title, inputs, steps, limits }: Template,
  known: Known,
): TemplateSummary => ({
  name,
  title,
  steps: Object.entries(steps).map(([key, { use }]) => stepOf(key, known.steps.resolveStep(use))),
  inputs: Object.entries(inputs).map(inputsWith(known.integrations.inputTypes())),
  maxRounds: limits.max_rounds,
});

/** The templates that Leo has. */
export const templatesWith = (known: Known): readonly TemplateSummary[] =>
  templateNames().map((name) => templateSummary(readTemplate(name), known));
