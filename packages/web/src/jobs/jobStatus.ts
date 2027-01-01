import type { JobSummary } from '@leo/core/api';
import type { AskKind } from '@leo/core/ask';
import type { JobStatus } from '@leo/core/job';

import type { ChipProps } from '@/ui/Chip/Chip';

export const KINDS: Readonly<Record<AskKind, string>> = {
  question: 'Question',
  permission: 'Permission',
  review: 'Review',
  plan: 'Plan',
};

export type StatusChip = { readonly label: string; readonly tone: NonNullable<ChipProps['tone']> };

const STATUSES: Readonly<Record<JobStatus, StatusChip>> = {
  running: { label: 'Working', tone: 'run' },
  waiting: { label: 'Waiting', tone: 'wait' },
  paused: { label: 'Paused', tone: 'plain' },
  stopped: { label: 'Stopped', tone: 'bad' },
  failed: { label: 'Failed', tone: 'bad' },
  done: { label: 'Done', tone: 'plain' },
};

/** A job's status in a word. One that waits for the owner says what for. */
export const statusOf = ({
  status,
  waitingOn,
}: Pick<JobSummary, 'status' | 'waitingOn'>): StatusChip =>
  waitingOn === null ? STATUSES[status] : { label: KINDS[waitingOn.kind], tone: 'wait' };
