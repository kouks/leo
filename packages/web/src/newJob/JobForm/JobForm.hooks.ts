import { type SubmitEvent, useEffect, useRef, useState } from 'react';

import { type Choices, CHOICES, sentOf } from '../choices';
import { firstGap, refsOf } from '../given';
import { useInputFields } from '../useInputFields';
import { useRefusal } from '../useRefusal';
import { useStarting } from '../useStarting';
import { useTemplateChoice } from '../useTemplateChoice';
import type { JobFormProps } from './JobForm';

const INVALID = '[data-invalid] :is(input, textarea, button)';

export const useJobForm = ({ templates, integrations }: JobFormProps) => {
  const form = useRef<HTMLFormElement>(null);
  const [choices, setChoices] = useState(CHOICES);
  const { template, hasChanged, isNew, choose } = useTemplateChoice(templates);
  const { refusal, problemOf, handleChanged, handleRefusal } = useRefusal();
  const { cellsOf, keepFor } = useInputFields({ integrations, problemOf, handleChanged });
  const { isStarting, handleStart } = useStarting(handleRefusal);

  // What is wrong with a field is read out once the focus is there.
  useEffect(() => {
    if (refusal !== null) form.current?.querySelector<HTMLElement>(INVALID)?.focus();
  }, [refusal]);

  const inputs = cellsOf(template.inputs, isNew);
  const gap = firstGap(inputs);
  return {
    ...{ form, template, hasChanged, inputs, isStarting },
    /** Why the job can't start yet. */
    gap: gap ?? undefined,
    options: templates.map(({ name, title }) => ({ id: name, label: title })),
    handleTemplate: (name: string) => {
      keepFor(choose(name));
    },
    choices: {
      ...{ choices, problemOf, maxRounds: template.maxRounds },
      onChange: (change: Partial<Choices>) => {
        setChoices((others) => ({ ...others, ...change }));
        Object.keys(change).forEach(handleChanged);
      },
    },
    handleSubmit: (event: SubmitEvent) => {
      event.preventDefault();
      if (gap !== null) return;
      void handleStart({ template: template.name, inputs: refsOf(inputs), ...sentOf(choices) });
    },
  };
};
