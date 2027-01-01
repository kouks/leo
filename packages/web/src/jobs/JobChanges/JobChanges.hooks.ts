import { useState } from 'react';

import type { ChangedFile, JobDiff } from '@leo/core/api';

import { useJobDiff } from '@/data/useLeo';

import type { JobChangesProps } from './JobChanges';

const NOTHING: JobDiff = { files: [], isCut: false };

const wordsFor = (commit: string | null, diff: JobDiff | 'failed' | null): string => {
  if (diff === 'failed') return 'Could not load the changes';
  return commit !== null && diff === null ? '' : 'No changes yet';
};

/** The first file is picked until the owner picks another, and again when that one is gone. */
export const useJobChanges = ({ job: { id, commit } }: JobChangesProps) => {
  const [path, setPath] = useState<string | null>(null);
  const diff = useJobDiff(id, commit);
  const { files, isCut } = diff === null || diff === 'failed' ? NOTHING : diff;
  return {
    /** What to say when there is no file. */
    words: wordsFor(commit, diff),
    files,
    picked: files.find((file) => file.path === path) ?? files[0] ?? null,
    isCut,
    pick: (file: ChangedFile) => () => {
      setPath(file.path);
    },
  };
};
