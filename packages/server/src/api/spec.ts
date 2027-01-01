import type { Spec } from '@leo/core/api';
import type { LoggedEvent } from '@leo/core/eventLog';
import type { Job } from '@leo/core/job';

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
export const specOf = ({ template }: Job, event: LoggedEvent): Spec | null => {
  if (event.type !== 'step_ended' || event.note === undefined) return null;
  return template.steps[event.step]?.use.id === 'spec' ? readSpec(event.note) : null;
};
