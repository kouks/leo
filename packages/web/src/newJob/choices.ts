import type { NewJob } from '@leo/core/newJob';

/** What the owner can choose for any job. */
export type Choices = {
  /** Empty for the repository's own. */
  readonly baseBranch: string;
  /** Null for the template's own. */
  readonly maxRounds: number | null;
  readonly notes: string;
  readonly approveSpec: boolean;
  readonly draftPr: boolean;
};

export const CHOICES: Choices = {
  baseBranch: '',
  maxRounds: null,
  notes: '',
  approveSpec: true,
  draftPr: false,
};

/** Without what is as Leo has it anyway. */
export const sentOf = ({
  baseBranch,
  maxRounds,
  notes,
  ...switches
}: Choices): Omit<NewJob, 'template' | 'inputs'> => ({
  ...(baseBranch.trim() !== '' && { baseBranch }),
  ...(maxRounds !== null && { maxRounds }),
  ...(notes.trim() !== '' && { notes }),
  ...switches,
});
