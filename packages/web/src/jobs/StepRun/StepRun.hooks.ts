import { useId } from 'react';

import type { Activity } from '@leo/core/activity';
import { must } from '@leo/core/assert';

import type { Run } from '../activityParts';
import { clock } from '../clock';
import { type StatusChip, statusOf } from '../jobStatus';
import type { StepRunProps } from './StepRun';

const chipOf = (ending: Activity | null, job: StepRunProps['job']): StatusChip => {
  if (!ending?.end) return statusOf(job);
  const { isBack, outcome } = ending.end;
  return { label: ending.text, tone: isBack || outcome === 'fail' ? 'bad' : 'plain' };
};

/** What the run handed over, or else the last thing it did. Its start and its end say nothing new. */
const gistOf = ({ lines, ending }: Run): Pick<Activity, 'text' | 'code'> | null => {
  const note = ending?.end?.note ?? null;
  if (note !== null) return { text: note };
  return lines.slice(0, -1).find((line) => line !== ending) ?? null;
};

/** `16:31 – 16:38`, or one time when that is all it took. A job that was cut short cuts its run. */
const timeOf = ({ lines, ending }: Run, { status, updatedAt }: StepRunProps['job']): string => {
  const start = clock(must(lines.at(-1), 'A run has a line').at);
  const isCut = status === 'stopped' || status === 'failed';
  const endedAt = ending?.at ?? (isCut ? updatedAt : null);
  const end = endedAt === null ? 'now' : clock(endedAt);
  return start === end ? start : `${start} – ${end}`;
};

/** The end of a run with all it had to say, which the header may have no room for. */
const wholeText = ({ text, end }: Activity): string => (end?.note ? `${text}: ${end.note}` : text);

export const useStepRun = ({ run, steps, job, seen, isOpen, onOpenChange }: StepRunProps) => {
  const id = useId();
  const ids = { gist: `${id}-gist`, time: `${id}-time` };
  const gist = gistOf(run);
  const stepOf = (wanted: string) =>
    must(
      steps.find(({ key }) => key === wanted),
      `The job has no step "${wanted}"`,
    );
  const { name, type } = stepOf(run.step);
  const end = run.ending?.end;
  const round = run.round === null ? null : `round ${run.round}`;
  const chip = chipOf(run.ending, job);
  const back = end?.isBack && end.to !== null ? `Back to ${stepOf(end.to).name}` : null;
  return {
    ...{ name, type, round, chip, back },
    gist,
    ids,
    describedBy: gist === null ? ids.time : `${ids.gist} ${ids.time}`,
    time: timeOf(run, job),
    lines: run.lines.map((line) => ({
      ...line,
      text: wholeText(line),
      // The first line comes with the run itself.
      isNew: line.seq > seen && line.seq !== run.id,
    })),
    handlePress: () => {
      onOpenChange(!isOpen);
    },
  };
};
