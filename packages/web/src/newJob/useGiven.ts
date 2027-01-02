import { useState } from 'react';

import type { TemplateInputSummary, TemplateSummary } from '@leo/core/api';

import { type Given, NOTHING } from './given';

/** Two templates share an input when it has the same name and takes the same thing. */
export const keyOf = ({ name, type }: TemplateInputSummary): string => `${name} ${type}`;

/** What the owner gives the job, by input. What the next template has no place for is gone. */
export const useGiven = () => {
  const [given, setGiven] = useState<Readonly<Record<string, Given>>>({});
  return {
    givenTo: (input: TemplateInputSummary): Given => given[keyOf(input)] ?? NOTHING,
    give: (input: TemplateInputSummary, next: Given) => {
      setGiven((others) => ({ ...others, [keyOf(input)]: next }));
    },
    keepFor: ({ inputs }: TemplateSummary) => {
      const kept = new Set(inputs.map(keyOf));
      setGiven((all) => Object.fromEntries(Object.entries(all).filter(([key]) => kept.has(key))));
    },
  };
};
