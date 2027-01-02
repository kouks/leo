import { useState } from 'react';

import { useNewJobActions } from '@/data/useLeo';

import { aboutOf, type InputFieldProps } from '../given';
import { useLookup } from '../useLookup';

export const useTypedInput = (props: InputFieldProps) => {
  const { input, given, onChange, problem } = props;
  const { find } = useNewJobActions();
  const { look, forget } = useLookup();
  /** Why what is typed stands for nothing. */
  const [refusal, setRefusal] = useState<string | undefined>();

  const handleChange = (text: string) => {
    setRefusal(undefined);
    onChange({ text, found: [] });
    const ref = text.trim();
    if (ref === '') {
      forget();
      return;
    }
    look({
      ask: () => find(input.type, ref),
      onAnswer: ({ value, problem: refused }) => {
        if (value !== null) onChange({ text, found: [value] });
        setRefusal(refused?.error);
      },
    });
  };

  const title = given.found[0]?.title;
  const wrong = refusal ?? problem;
  return {
    field: {
      ...aboutOf({ ...props, problem: wrong }),
      ...(title !== undefined && { description: title }),
      value: given.text,
      onChange: handleChange,
    },
    news: wrong ?? title,
  };
};
