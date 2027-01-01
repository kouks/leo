import { useState } from 'react';

import type { JobDetail } from '@leo/core/api';

import { useJobDetail } from '@/data/useLeo';
import { dayAndClock } from '@/jobs/clock';
import { statusOf } from '@/jobs/jobStatus';
import { usageOf } from '@/jobs/usage';
import { useNow } from '@/jobs/useNow';
import { cameFrom } from '@/navigation';
import { href } from '@/routes';

import type { JobProps } from './Job';

export type MetaPart = { readonly text: string; readonly href?: string | undefined };

/** `14 · LIN-482 · acme/web · round 2 of 3`. The round only counts once the job was sent back. */
const metaOf = ({ summary, inputs }: JobDetail): readonly MetaPart[] => {
  const { id, source, round, maxRounds } = summary;
  const repository = inputs.find(
    ({ type, ref }) => type === 'github.repository' && ref !== source?.ref,
  );
  const references = [source, repository].flatMap((input) => input ?? []);
  return [
    { text: id },
    ...references.map(({ ref, url }) => ({ text: ref, href: url })),
    ...(round > 1 ? [{ text: `round ${round} of ${maxRounds}` }] : []),
  ];
};

/** The list the owner opened the job from. */
const backToList = () => {
  const isFromHistory = cameFrom() === 'history';
  return isFromHistory
    ? { href: href('history'), label: 'History' }
    : { href: href('dashboard'), label: 'Dashboard' };
};

/** The runs that the owner opened or shut. Their list is gone while another tab is open. */
const useRuns = () => {
  const [opened, setOpened] = useState<Readonly<Record<number, boolean>>>({});
  return {
    opened,
    onOpenChange: (run: number, isOpen: boolean) => {
      setOpened((others) => ({ ...others, [run]: isOpen }));
    },
  };
};

export const useJob = ({ id }: JobProps) => {
  const [back] = useState(backToList);
  const detail = useJobDetail(id);
  const now = useNow();
  const runs = useRuns();
  if (detail === null || detail === 'missing')
    return { isMissing: detail === 'missing', back, job: null };
  const { summary, steps, item, controls, activity, spec, checks, inputs } = detail;
  return {
    isMissing: false,
    back,
    job: {
      name: summary.name,
      status: statusOf(summary),
      meta: metaOf(detail),
      position: { status: summary.status, currentStep: summary.currentStep },
      steps,
      item,
      steering: { jobId: id, controls },
      runs: { ...runs, activity, steps, job: summary },
      spec,
      checks,
      summary,
      facts: {
        template: {
          title: summary.template.title,
          href: href('template', summary.template.name),
        },
        started: dayAndClock(summary.startedAt, now),
        usage: usageOf(summary.tokens),
        inputs,
      },
    },
  };
};
