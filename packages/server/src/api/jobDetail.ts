import type { Activity, JobDetail, Spec } from '@leo/core/api';
import { must } from '@leo/core/assert';
import type { LoggedEvent } from '@leo/core/eventLog';
import type { Job } from '@leo/core/job';

import { activityOf } from './activity';
import { inputsOf, stepsOf, summaryOf } from './jobSummary';
import { advance, type Progress } from './progress';

const POINT = /^\s*(?:[-*]|\d+\.)\s+/;

/** Reads a spec's Markdown: the lines of its lists are the points, the rest is the lead. */
const readSpec = (markdown: string): Spec => {
  const lines = markdown.split('\n').filter((line) => line.trim() !== '');
  return {
    lead: lines.filter((line) => !POINT.test(line)).join(' '),
    points: lines.filter((line) => POINT.test(line)).map((line) => line.replace(POINT, '')),
  };
};

/** The spec, when the event is the Spec step handing it to the next one. */
export const specOf = (job: Job, event: LoggedEvent): Spec | null => {
  if (event.type !== 'step_ended' || event.note === undefined) return null;
  return job.template.steps[event.step]?.use.id === 'spec' ? readSpec(event.note) : null;
};

/** Everything the Job screen shows, from all of the job's events. */
export const detailOf = (events: readonly LoggedEvent[]): JobDetail => {
  const activity: Activity[] = [];
  let spec: Spec | null = null;
  let progress: Progress | undefined;
  for (const event of events) {
    const line = activityOf(progress?.job, event);
    if (line !== null) activity.push(line);
    progress = advance(progress, event);
    spec = specOf(progress.job, event) ?? spec;
  }
  const last = must(progress, 'A job with no events has no detail');
  return {
    summary: summaryOf(last),
    steps: stepsOf(last.job.template),
    activity: activity.reverse(),
    spec,
    inputs: inputsOf(last.job),
  };
};
