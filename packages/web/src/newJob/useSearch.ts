import { useState } from 'react';

import type { FoundInput } from '@leo/core/integration';

import type { Attempt } from '@/data/api';
import { useNewJobActions } from '@/data/useLeo';

import { useLookup } from './useLookup';

/** Finds what a job can be given, by the owner's words. */
export const useSearch = (type: string) => {
  const { search } = useNewJobActions();
  const { look } = useLookup();
  const [words, setWords] = useState('');
  const [answer, setAnswer] = useState<Attempt<readonly FoundInput[]> | null>(null);
  const find = (next: string, isUrgent = false) => {
    setWords(next);
    look({ ask: () => search(type, next.trim()), onAnswer: setAnswer, isUrgent });
  };
  return {
    words,
    found: answer?.value ?? [],
    /** What there is to say when nothing is found. */
    note: answer === null ? 'Searching' : (answer.problem?.error ?? 'No match'),
    onWords: (next: string) => {
      find(next);
    },
    /** What comes first before the owner has typed anything. */
    onOpenChange: (isOpen: boolean) => {
      if (isOpen) find('', true);
    },
  };
};
