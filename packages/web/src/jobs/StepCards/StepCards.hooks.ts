import { useLayoutEffect, useRef } from 'react';

import type { JobStatus } from '@leo/core/job';

import { markOf } from '@/ui/integrationMarks';

import { lightingOf } from '../lighting';
import { type StageState, stageStates } from '../stages';
import type { StepCardsProps } from './StepCards';

/** How the step that the job is in is doing. */
const CURRENT: Readonly<Record<JobStatus, string>> = {
  running: 'Working',
  waiting: 'Waiting for you',
  paused: 'Paused',
  stopped: 'Stopped',
  failed: 'Failed',
  done: 'Done',
};

/** What a card's look says, in words. */
const wordsOf = (state: StageState, status: JobStatus, times: number): string => {
  const how = state === 'done' ? 'Done' : CURRENT[status];
  return [...(state === 'ahead' ? [] : [how]), ...(times > 1 ? [`ran ${times} times`] : [])].join(
    ', ',
  );
};

/** Brings the card of the step that the job is in to the middle, and leaves the page where it is. */
const useCurrentInView = (currentStep: string | null) => {
  const scroller = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const card = scroller.current?.querySelector<HTMLElement>('[aria-current]');
    if (!scroller.current || !card) return;
    const middle = card.offsetLeft + card.offsetWidth / 2;
    scroller.current.scrollLeft = middle - scroller.current.clientWidth / 2;
  }, [currentStep]);
  return scroller;
};

export const useStepCards = ({ steps, job, runs, lit, onLight, onShow }: StepCardsProps) => {
  const scroller = useCurrentInView(job.currentStep);
  const states = stageStates(steps, job);
  return {
    scroller,
    cards: steps.map(({ key, name, type, about }, index) => {
      const state = states[index] ?? 'ahead';
      const times = runs[key] ?? 0;
      return {
        ...{ key, name, type, state },
        about: type === 'action' && about !== undefined ? markOf(about).name : about,
        times: times > 1 ? times : null,
        words: wordsOf(state, job.status, times),
        isCurrent: key === job.currentStep,
        isLit: key === lit,
        handlers:
          times === 0
            ? null
            : {
                onPress: () => {
                  onShow(key);
                },
                ...lightingOf(key, onLight),
              },
      };
    }),
  };
};
