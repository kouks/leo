import { useState } from 'react';

import type { TemplateSummary } from '@leo/core/api';
import { must } from '@leo/core/assert';

import { keyOf } from './useGiven';

/** The template of the new job: the first one, until the owner picks another. */
export const useTemplateChoice = (templates: readonly TemplateSummary[]) => {
  const [choice, setChoice] = useState<{
    readonly name: string;
    /** The inputs that were there already. */
    readonly had: readonly string[];
  } | null>(null);
  const named = (wanted: string | undefined) => templates.find(({ name }) => name === wanted);
  const template = must(named(choice?.name) ?? templates[0], 'Leo has no templates');
  return {
    template,
    hasChanged: choice !== null,
    /** Whether an input came with the template. Nothing is new on a page that just opened. */
    isNew: (key: string): boolean => choice !== null && !choice.had.includes(key),
    /** Returns it. */
    choose: (name: string): TemplateSummary => {
      setChoice({ name, had: template.inputs.map(keyOf) });
      return must(named(name), `There is no template ${name}`);
    },
  };
};
