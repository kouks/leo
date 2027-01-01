import { useState } from 'react';

import type { Choice } from '@leo/core/ask';

import type { AskFormProps } from './AskForm';

const NOTE = 'What should change';

export const useAskForm = ({ ask, onAnswer }: AskFormProps) => {
  const [note, setNote] = useState('');
  const said = note.trim();
  const buttonOf = ({ id, needsNote = false }: Choice, index: number) => ({
    variant: index === 0 ? ('primary' as const) : ('default' as const),
    onPress: () => {
      onAnswer({ choice: id, ...(said !== '' && { note: said }) });
    },
    ...(needsNote && said === '' && { disabledReason: 'Say what should change first' }),
  });
  return {
    // What an agent wants a command for is in its own words.
    reason: ask.kind === 'permission' && ask.reason !== undefined ? `“${ask.reason}”` : ask.reason,
    hints: ask.choices.filter(({ hint }) => hint !== undefined),
    note: ask.choices.some(({ needsNote }) => needsNote)
      ? { label: NOTE, placeholder: NOTE, value: note, onChange: setNote }
      : null,
    answers: ask.choices.map((choice, index) => ({ ...choice, button: buttonOf(choice, index) })),
    handleWords: (text: string) => {
      onAnswer({ text });
    },
  };
};
