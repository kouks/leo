import { useState } from 'react';

import type { JobDetail } from '@leo/core/api';

import { useJobDetail } from '@/data/useLeo';
import { runCounts } from '@/jobs/activityParts';
import { dayAndClock } from '@/jobs/clock';
import { statusOf } from '@/jobs/jobStatus';
import type { TurnPanelProps } from '@/jobs/TurnPanel/TurnPanel';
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

/** What the owner approves, when that is what the job waits for: what its runs made so far. */
const workOf = ({ summary, steps, item, activity }: JobDetail): TurnPanelProps['work'] => {
  const asking = steps.find(({ key }) => key === item?.step);
  if (asking?.type !== 'human') return undefined;
  const ends = activity.flatMap(({ end }) => end ?? []);
  return {
    job: summary,
    spec: ends.find(({ spec }) => spec !== undefined)?.spec ?? null,
    checks: ends.find(({ checks }) => checks !== undefined)?.checks ?? [],
  };
};

const factsOf = ({ summary, inputs }: JobDetail, now: number) => ({
  template: { title: summary.template.title, href: href('template', summary.template.name) },
  started: dayAndClock(summary.startedAt, now),
  usage: usageOf(summary.tokens),
  inputs,
});

/** The runs that the owner opened or shut. */
const useOpened = () => {
  const [opened, setOpened] = useState<Readonly<Record<number, boolean>>>({});
  return {
    opened,
    onOpenChange: (run: number, isOpen: boolean) => {
      setOpened((others) => ({ ...others, [run]: isOpen }));
    },
  };
};

/** The step whose run the pointer or the focus is on. */
const useLit = () => {
  const [lit, setLit] = useState<string | null>(null);
  return {
    lit,
    onLight: (step: string, isLit: boolean) => {
      // A run that the focus leaves must not put out the one that the pointer is on.
      setLit((current) => (isLit ? step : current === step ? null : current));
    },
  };
};

export const useJob = ({ id }: JobProps) => {
  const [back] = useState(backToList);
  const detail = useJobDetail(id);
  const now = useNow();
  const opened = useOpened();
  const { lit, onLight } = useLit();
  // Here and not in the box, which goes with its run: the next agent's has the words again.
  const [text, setText] = useState('');
  if (detail === null || detail === 'missing')
    return { isMissing: detail === 'missing', back, job: null };
  const { summary, steps, item, controls, activity, unread } = detail;
  const work = workOf(detail);
  const message = { controls, text, onTextChange: setText };
  return {
    isMissing: false,
    back,
    job: {
      name: summary.name,
      status: statusOf(summary),
      meta: metaOf(detail),
      steering: { jobId: id, controls },
      cards: { steps, job: summary, runs: runCounts(activity), lit },
      turn: { item, ...(work && { work }) },
      runs: { ...opened, activity, steps, job: summary, message, unread, onLight },
      facts: factsOf(detail, now),
    },
  };
};
