import { Button } from 'react-aria-components';

import type { JobSummary, StepSummary } from '@leo/core/api';

import { Chip } from '@/ui/Chip/Chip';
import { Fold } from '@/ui/Fold/Fold';
import { Icon } from '@/ui/Icon/Icon';
import { KindBadge } from '@/ui/KindBadge/KindBadge';

import { ActivityLine } from '../ActivityLine/ActivityLine';
import type { Run } from '../activityParts';
import * as css from './StepRun.css';
import { useStepRun } from './StepRun.hooks';

export type StepRunProps = {
  readonly run: Run;
  /** The job's steps, which have the names. */
  readonly steps: readonly StepSummary[];
  /** How the job is doing. So is a run that has not ended. */
  readonly job: Pick<JobSummary, 'status' | 'waitingOn' | 'updatedAt'>;
  /** The newest line that was there when the list opened. Later ones move in. */
  readonly seen: number;
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
};

type View = ReturnType<typeof useStepRun>;

const result = ({ chip, back, gist, ids }: View) => (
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
        {gist.text} {gist.code !== undefined && <code>{gist.code}</code>}
      </span>
    )}
  </span>
);

const line = ({ seq, at, text, code, isNew }: View['lines'][number]) => (
  <li key={seq} className={isNew ? css.newLine : css.line}>
    <ActivityLine at={at} text={text} code={code} />
  </li>
);

/**
 * One time that a step ran: how it went and where it sent the job. It opens to what it did. What is
 * hidden from screen readers describes the button instead, so that its name stays short.
 */
export const StepRun = (props: StepRunProps) => {
  const view = useStepRun(props);
  const { type, name, round, time, ids, describedBy, lines, handlePress } = view;
  const { isOpen } = props;
  return (
    <div className={css.root}>
      <Button
        className={css.header}
        aria-expanded={isOpen}
        aria-describedby={describedBy}
        onPress={handlePress}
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
      <Fold isOpen={isOpen}>
        <ol className={css.lines}>{lines.map(line)}</ol>
      </Fold>
    </div>
  );
};
