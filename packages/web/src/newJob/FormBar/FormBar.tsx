import { Bar } from '@/layout/Bar/Bar';
import { Button } from '@/ui/Button/Button';
import { Chip } from '@/ui/Chip/Chip';
import { LinkButton } from '@/ui/LinkButton/LinkButton';

export type FormBarProps = {
  /** How many jobs this one would wait behind. */
  readonly ahead: number;
  readonly back: string;
  /** Why the job can't start yet. */
  readonly gap?: string | undefined;
  readonly isStarting: boolean;
};

/** The top of the form, with the button that sends it. */
export const FormBar = ({ ahead, back, gap, isStarting }: FormBarProps) => (
  <Bar
    title="New job"
    end={
      <>
        {ahead > 0 && <Chip tone="wait">Queues behind {ahead}</Chip>}
        <LinkButton href={back} variant="quiet">
          Cancel
        </LinkButton>
        <Button type="submit" variant="primary" {...(gap !== undefined && { disabledReason: gap })}>
          {isStarting ? 'Starting' : 'Start job'}
        </Button>
      </>
    }
  />
);
