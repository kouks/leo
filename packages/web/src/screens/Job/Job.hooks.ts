import { useState } from 'react';

import type { Activity } from '@leo/core/activity';
import type { JobDetail } from '@leo/core/api';

import { useJobDetail } from '@/data/useLeo';
import { partsOf, runCounts } from '@/jobs/activityParts';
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

/** What the newest run that has it made. */
const newest = <K extends 'spec' | 'checks'>(activity: readonly Activity[], key: K) =>
  activity.find(({ end }) => end?.[key] !== undefined)?.end?.[key];

/** What the owner approves, when that is what the job waits for: what its runs made so far. */
const workOf = ({ summary, steps, item, activity }: JobDetail): TurnPanelProps['work'] => {
  const isPlan = item?.ask.kind === 'plan';
  const isHuman = steps.some(({ key, type }) => key === item?.step && type === 'human');
  if (!isPlan && !isHuman) return undefined;
  return {
    // Nothing is built yet when they approve a plan.
    job: isPlan ? { ...summary, commit: null } : summary,
    spec: newest(activity, 'spec') ?? null,
    checks: newest(activity, 'checks') ?? [],
  };
};

const factsOf = ({ summary, inputs }: JobDetail, now: number) => ({
  template: { title: summary.template.title, href: href('template', summary.template.name) },
  started: dayAndClock(summary.startedAt, now),
  usage: usageOf(summary.tokens),
  inputs,
});

/** The runs that the owner opened or shut, and the one that they went to from a card. */
const useOpened = () => {
  const [opened, setOpened] = useState<Readonly<Record<number, boolean>>>({});
  const [goTo, setGoTo] = useState<{ readonly run: number } | null>(null);
  return {
    runs: {
      ...{ opened, goTo },
      onOpenChange: (run: number, isOpen: boolean) => {
        setOpened((others) => ({ ...others, [run]: isOpen }));
      },
    },
    /** Opens all runs of a step and shuts every other one. */
    show: (wanted: string, activity: readonly Activity[]) => {
      const runs = partsOf(activity).flatMap((part) => ('lines' in part ? part : []));
      setOpened(Object.fromEntries(runs.map(({ id, step }) => [id, step === wanted])));
      const newest = runs.find(({ step }) => step === wanted);
      setGoTo(newest ? { run: newest.id } : null);
    },
  };
};

/** The step that the pointer or the focus is on. */
const useLit = () => {
  const [lit, setLit] = useState<string | null>(null);
  return {
    lit,
    onLight: (step: string, isLit: boolean) => {
      // What the focus leaves must not put out what the pointer is on.
      setLit((current) => (isLit ? step : current === step ? null : current));
    },
  };
};

export const useJob = ({ id }: JobProps) => {
  const [back] = useState(() => ({ href: cameFrom(), label: 'Jobs' }));
  const detail = useJobDetail(id);
  const now = useNow();
  const { runs, show } = useOpened();
  // Each lights up the other, and shows by itself that the pointer is on it.
  const onCards = useLit();
  const onRuns = useLit();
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
      cards: {
        ...{ steps, job: summary, runs: runCounts(activity) },
        ...{ lit: onRuns.lit, onLight: onCards.onLight },
        onShow: (step: string) => {
          show(step, activity);
        },
      },
      turn: { item, ...(work && { work }) },
      runs: {
        ...{ ...runs, activity, steps, job: summary, message, unread },
        ...{ lit: onCards.lit, onLight: onRuns.onLight },
      },
      facts: factsOf(detail, now),
    },
  };
};
