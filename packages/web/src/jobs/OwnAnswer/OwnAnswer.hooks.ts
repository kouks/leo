import { type SubmitEvent, useState } from 'react';

import type { OwnAnswerProps } from './OwnAnswer';

export const useOwnAnswer = ({ onAnswer }: OwnAnswerProps) => {
  const [value, setValue] = useState('');
  const text = value.trim();
  const handleSubmit = (event: SubmitEvent) => {
    event.preventDefault();
    if (text !== '') onAnswer(text);
  };
  return {
    field: { value, onChange: setValue },
    send: text === '' ? { disabledReason: 'Type an answer first' } : {},
    handleSubmit,
  };
};
