import { type FocusEvent, useId, useState } from 'react';

import type { Activity } from '@leo/core/activity';
import type { StepSummary } from '@leo/core/api';
import { must } from '@leo/core/assert';

import type { Run } from '../activityParts';
import { checksLine } from '../checkResult';
import { clock } from '../clock';
import { type StatusChip, statusOf } from '../jobStatus';
import type { StepRunProps } from './StepRun';

const chipOf = (ending: Activity | null, job: StepRunProps['job']): StatusChip => {
  if (!ending?.end) return statusOf(job);
  const { isBack, outcome } = ending.end;
  return { label: ending.text, tone: isBack || outcome === 'fail' ? 'bad' : 'plain' };
};

/** What the run handed over, or else the last thing it did. Its start and its end say nothing new. */
const saidOf = ({ lines, ending }: Run): Pick<Activity, 'text' | 'code'> | null => {
  const { note = null, checks = [] } = ending?.end ?? {};
  if (note !== null) return { text: note };
  if (checks.length > 0) return { text: checksLine(checks) };
  return lines.slice(0, -1).find((line) => line !== ending && !line.isFromOwner) ?? null;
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

/** What a run made is only put on the page, and loaded, once the owner opens it. */
const useHasOpened = (isOpen: boolean): boolean => {
  const [hasOpened, setHasOpened] = useState(isOpen);
  if (isOpen && !hasOpened) setHasOpened(true);
  return hasOpened;
};

const handlersOf = ({ run, isOpen, onOpenChange, onLight }: StepRunProps) => ({
  onPress: () => {
    onOpenChange(!isOpen);
  },
  onHoverStart: () => onLight?.(run.step, true),
  onHoverEnd: () => onLight?.(run.step, false),
  onFocus: ({ target }: FocusEvent) => {
    // A press leaves the focus on the run too, and then it goes by the pointer.
    if (target.matches(':focus-visible')) onLight?.(run.step, true);
  },
  onBlur: () => onLight?.(run.step, false),
});

/** What the run comes to in one line: how it ended, where that led, and what it changed or said. */
const resultOf = ({ run, job }: StepRunProps, stepOf: (key: string) => StepSummary) => {
  const end = run.ending?.end;
  return {
    chip: chipOf(run.ending, job),
    back: end?.isBack && end.to !== null ? `Back to ${stepOf(end.to).name}` : null,
    gist: end?.changes ?? saidOf(run),
  };
};

/** What the open run has above its lines: what it made, or else a way to talk to its agent. */
const bodyOf = ({ run, job, message }: StepRunProps, name: string) => {
  const { ending } = run;
  if (ending !== null) return { made: { jobId: job.id, ending }, message: null };
  const isHeard = message?.controls.message === null;
  return { made: null, message: isHeard ? { ...message, jobId: job.id, to: name } : null };
};

export const useStepRun = (props: StepRunProps) => {
  const { run, steps, job, seen, unread = [], isOpen } = props;
  const id = useId();
  const hasOpened = useHasOpened(isOpen && run.ending !== null);
  const ids = { gist: `${id}-gist`, time: `${id}-time` };
  const stepOf = (wanted: string) =>
    must(
      steps.find(({ key }) => key === wanted),
      `The job has no step "${wanted}"`,
    );
  const { name, type } = stepOf(run.step);
  const result = resultOf(props, stepOf);
  const { made, message } = bodyOf(props, name);
  return {
    ...{ name, type, ids, result, message },
    round: run.round === null ? null : `round ${run.round}`,
    describedBy: result.gist === null ? ids.time : `${ids.gist} ${ids.time}`,
    time: timeOf(run, job),
    made: hasOpened ? made : null,
    lines: run.lines.map((line) => ({
      ...line,
      text: wholeText(line),
      isUnread: unread.includes(line.seq),
      // The first line comes with the run itself.
      isNew: line.seq > seen && line.seq !== run.id,
    })),
    handlers: handlersOf(props),
  };
};
