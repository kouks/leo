import { type SubmitEvent, useState } from 'react';

import type { NameFormProps } from './NameForm';

export const useNameForm = ({ name: before = '', onSave }: NameFormProps) => {
  const [name, setName] = useState(before);
  const [hasFailed, setHasFailed] = useState(false);
  const trimmed = name.trim();
  return {
    field: {
      value: name,
      onChange: setName,
      ...(hasFailed && trimmed === '' && { errorMessage: 'Give the view a name' }),
    },
    handleSubmit: (event: SubmitEvent, close: () => void) => {
      event.preventDefault();
      if (trimmed === '') {
        setHasFailed(true);
        return;
      }
      onSave(trimmed);
      close();
    },
  };
};
