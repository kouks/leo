import { useState } from 'react';

import type { JobDetail } from '@leo/core/api';

import { useJobDetail } from '@/data/useLeo';
import { dayAndClock } from '@/jobs/clock';
import { statusOf } from '@/jobs/jobStatus';
import { useNow } from '@/jobs/useNow';
import { cameFrom } from '@/navigation';
import { href } from '@/routes';

import type { JobProps } from './Job';

/** `14 · LIN-482 · acme/web · round 2 of 3`. The round only counts once the job was sent back. */
const metaOf = ({ summary, inputs }: JobDetail): string => {
  const { id, source, round, maxRounds } = summary;
  const repository = inputs.find(({ type }) => type === 'github.repository')?.ref;
  const rounds = round > 1 ? `round ${round} of ${maxRounds}` : null;
  return [id, source, repository, rounds].filter(Boolean).join(' · ');
};

/** The list the owner opened the job from. */
const backToList = () => {
  const isFromHistory = cameFrom() === 'history';
  return isFromHistory
    ? { href: href('history'), label: 'History' }
    : { href: href('dashboard'), label: 'Dashboard' };
};

export const useJob = ({ id }: JobProps) => {
  const [back] = useState(backToList);
  const detail = useJobDetail(id);
  const now = useNow();
  if (detail === null || detail === 'missing')
    return { isMissing: detail === 'missing', back, job: null };
  const { summary, steps, activity, spec, inputs } = detail;
  return {
    isMissing: false,
    back,
    job: {
      name: summary.name,
      status: statusOf(summary),
      meta: metaOf(detail),
      position: { status: summary.status, currentStep: summary.currentStep },
      steps,
      activity,
      spec,
      facts: {
        template: summary.template.title,
        started: dayAndClock(summary.startedAt, now),
        inputs,
      },
    },
  };
};
