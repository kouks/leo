import { Button } from 'react-aria-components';

import type { JobSummary, StepSummary } from '@leo/core/api';
import type { ControlProblems } from '@leo/core/controls';

import { Chip } from '@/ui/Chip/Chip';
import { Fold } from '@/ui/Fold/Fold';
import { Icon } from '@/ui/Icon/Icon';
import { KindBadge } from '@/ui/KindBadge/KindBadge';

import { ActivityLine } from '../ActivityLine/ActivityLine';
import type { Run } from '../activityParts';
import { LineCounts } from '../LineCounts/LineCounts';
import { MessageBox } from '../MessageBox/MessageBox';
import { RunParts } from '../RunParts/RunParts';
import * as css from './StepRun.css';
import { useStepRun } from './StepRun.hooks';

export type StepRunProps = {
  readonly run: Run;
  /** The job's steps, which have the names. */
  readonly steps: readonly StepSummary[];
  /** How the job is doing. So is a run that has not ended. */
  readonly job: Pick<JobSummary, 'id' | 'status' | 'waitingOn' | 'updatedAt'>;
  /** What the owner can do to the job. With them, the run at work takes a message. */
  readonly controls?: ControlProblems;
  /** The lines with what the owner said that no agent has read yet, by their `seq`. */
  readonly unread?: readonly number[];
  /** The newest line that was there when the list opened. Later ones move in. */
  readonly seen: number;
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
  /** The pointer or the keyboard came to the run of this step, or left it. */
  readonly onLight?: (step: string, isLit: boolean) => void;
};

type View = ReturnType<typeof useStepRun>;

const gistOf = (gist: NonNullable<View['result']['gist']>) =>
  'files' in gist ? (
    <>
      {gist.files} {gist.files === 1 ? 'file' : 'files'}
      {gist.added + gist.removed > 0 && ', '}
      <LineCounts {...gist} />
    </>
  ) : (
    <>
      {gist.text} {gist.code !== undefined && <code>{gist.code}</code>}
    </>
  );

const result = ({ result: { chip, back, gist }, ids }: View) => (
  <span className={css.result}>
    <span className={css.outcome}>
      <Chip tone={chip.tone}>{chip.label}</Chip>
    </span>{' '}
    {back !== null && (
      <span className={css.back}>
        <Icon name="sentBack" />
        {back}
      </span>
    )}
    {gist !== null && (
      <span id={ids.gist} className={css.gist} aria-hidden="true">
        {gistOf(gist)}
      </span>
    )}
  </span>
);

const body = ({ made, message, lines }: View) => (
  <div className={css.body}>
    {message !== null && (
      <div className={css.message}>
        <MessageBox {...message} />
      </div>
    )}
    {made !== null && <RunParts {...made} />}
    <ol className={css.lines}>
      {lines.map(({ isNew, ...line }) => (
        <li key={line.seq} className={isNew ? css.newLine : css.line}>
          <ActivityLine {...line} />
        </li>
      ))}
    </ol>
  </div>
);

/**
 * One time that a step ran: how it went and where it sent the job. It opens to what it made and did.
 * What is hidden from screen readers describes the button instead, so that its name stays short.
 */
export const StepRun = (props: StepRunProps) => {
  const view = useStepRun(props);
  const { type, name, round, time, ids, describedBy, handlers } = view;
  const { isOpen } = props;
  return (
    <div className={css.root}>
      <Button
        className={css.header}
        aria-expanded={isOpen}
        aria-describedby={describedBy}
        {...handlers}
      >
        <span className={css.badge} aria-hidden="true">
          <KindBadge type={type} />
        </span>
        <span className={css.name}>
          {name}
          {round !== null && (
            <>
              {' '}
              <span className={css.round}>{round}</span>
            </>
          )}
        </span>{' '}
        {result(view)}
        <span id={ids.time} className={css.time} aria-hidden="true">
          {time}
        </span>
        <span className={css.chevron}>
          <Icon name="chevron" />
        </span>
      </Button>
      <Fold isOpen={isOpen}>{body(view)}</Fold>
    </div>
  );
};
