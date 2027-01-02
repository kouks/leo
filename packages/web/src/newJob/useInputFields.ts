import type { TemplateInputSummary } from '@leo/core/api';
import type { IntegrationSummary } from '@leo/core/integrationApi';

import type { Given, InputFieldProps } from './given';
import { keyOf, useGiven } from './useGiven';
import type { useRefusal } from './useRefusal';

export type InputCell = InputFieldProps & {
  readonly key: string;
  /** Whether it came with the template that the owner just picked. */
  readonly isNew: boolean;
};

/** Why an input is of no use now. */
const offReasonOf = (
  { type }: TemplateInputSummary,
  integrations: readonly IntegrationSummary[],
): string | undefined => {
  const id = type.split('.')[0] ?? '';
  const integration = integrations.find((each) => each.id === id);
  return integration?.isEnabled === true ? undefined : `${integration?.name ?? id} is switched off`;
};

type Options = Pick<ReturnType<typeof useRefusal>, 'problemOf' | 'handleChanged'> & {
  readonly integrations: readonly IntegrationSummary[];
};

/** A field for each input of the template, with what the owner has put in it. */
export const useInputFields = ({ integrations, problemOf, handleChanged }: Options) => {
  const { givenTo, give, keepFor } = useGiven();
  const cellOf = (input: TemplateInputSummary): Omit<InputCell, 'isNew'> => ({
    ...{ input, key: keyOf(input), given: givenTo(input) },
    problem: problemOf(input.name),
    offReason: offReasonOf(input, integrations),
    onChange: (given: Given) => {
      give(input, given);
      handleChanged(input.name);
    },
  });
  return {
    keepFor,
    // The short ones stand beside each other, before those that take a line of their own.
    cellsOf: (inputs: readonly TemplateInputSummary[], isNew: (key: string) => boolean) =>
      inputs
        .toSorted((a, b) => Number(a.isMany) - Number(b.isMany))
        .map((input): InputCell => ({ ...cellOf(input), isNew: isNew(keyOf(input)) })),
  };
};
