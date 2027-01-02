import { Fragment } from 'react';

import { ActivityList } from '@/jobs/ActivityList/ActivityList';
import { JobControls } from '@/jobs/JobControls/JobControls';
import { JobFacts } from '@/jobs/JobFacts/JobFacts';
import { StepCards } from '@/jobs/StepCards/StepCards';
import { TurnPanel } from '@/jobs/TurnPanel/TurnPanel';
import { Bar } from '@/layout/Bar/Bar';
import * as columns from '@/layout/Columns.css';
import { Chip } from '@/ui/Chip/Chip';
import { TextLink } from '@/ui/TextLink/TextLink';

import { NotFound } from '../NotFound/NotFound';
import * as css from './Job.css';
import { type MetaPart, useJob } from './Job.hooks';

export type JobProps = { readonly id: string };

const metaPart = ({ text, href }: MetaPart, index: number) => (
  <Fragment key={text}>
    {index > 0 && ' · '}
    <TextLink href={href}>{text}</TextLink>
  </Fragment>
);

/** One job in full: where it is, what each of its runs made and what it was given. */
export const Job = (props: JobProps) => {
  const { isMissing, back, job } = useJob(props);
  if (isMissing) return <NotFound title="Job not found" />;
  if (job === null) return <Bar title={`Job ${props.id}`} back={back} />;
  const { name, status, meta, steering, cards, turn, runs, facts } = job;
  return (
    <>
      <Bar title={name} back={back} end={<JobControls {...steering} />}>
        <Chip tone={status.tone}>{status.label}</Chip>
        <span className={css.meta}>{meta.map(metaPart)}</span>
      </Bar>
      <StepCards {...cards} />
      <div className={columns.body}>
        <div className={columns.main}>
          <TurnPanel {...turn} />
          <ActivityList {...runs} />
        </div>
        <div className={columns.side}>
          <JobFacts {...facts} />
        </div>
      </div>
    </>
  );
};
