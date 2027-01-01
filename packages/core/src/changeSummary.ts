import type { ChangedFile, JobDiff } from './api';

/** A file as the gate's rules see it. */
export type FileSummary = Omit<ChangedFile, 'hunks'> & {
  /** What the lines that were added say. Null when they are not known. */
  readonly addedLines: readonly string[] | null;
};

export type ChangeSummary = {
  readonly files: readonly FileSummary[];
  /** Whether the change is bigger than what is here, so that no rule can call it safe. */
  readonly isCut: boolean;
};

export const summarizeChange = ({ files, isCut }: JobDiff): ChangeSummary => ({
  files: files.map(({ hunks, ...file }) => ({
    ...file,
    addedLines:
      hunks?.flatMap((lines) => lines.flatMap(({ kind, text }) => (kind === 'add' ? text : []))) ??
      null,
  })),
  isCut,
});
