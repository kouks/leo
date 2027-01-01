import { Fragment, type ReactNode } from 'react';

import { ActivityList } from '@/jobs/ActivityList/ActivityList';
import { CheckList } from '@/jobs/CheckList/CheckList';
import { JobChanges } from '@/jobs/JobChanges/JobChanges';
import { JobControls } from '@/jobs/JobControls/JobControls';
import { JobFacts } from '@/jobs/JobFacts/JobFacts';
import { MessageBox } from '@/jobs/MessageBox/MessageBox';
import { SpecText } from '@/jobs/SpecText/SpecText';
import { StepRail } from '@/jobs/StepRail/StepRail';
import { TurnPanel } from '@/jobs/TurnPanel/TurnPanel';
import { Bar } from '@/layout/Bar/Bar';
import { Chip } from '@/ui/Chip/Chip';
import { Tabs } from '@/ui/Tabs/Tabs';
import { TextLink } from '@/ui/TextLink/TextLink';

import { NotFound } from '../NotFound/NotFound';
import * as css from './Job.css';
import { type MetaPart, useJob } from './Job.hooks';

export type JobProps = { readonly id: string };

const none = (words: string) => <p className={css.none}>{words}</p>;
const padded = (content: ReactNode) => <div className={css.padded}>{content}</div>;

const metaPart = ({ text, href }: MetaPart, index: number) => (
  <Fragment key={text}>
    {index > 0 && ' · '}
    <TextLink href={href}>{text}</TextLink>
  </Fragment>
);

const tabsOf = ({ runs, spec, summary, checks }: NonNullable<ReturnType<typeof useJob>['job']>) => [
  { id: 'activity', label: 'Activity', content: <ActivityList {...runs} /> },
  {
    id: 'spec',
    label: 'Spec',
    content: spec === null ? none('Not written yet') : padded(<SpecText spec={spec} />),
  },
  { id: 'diff', label: 'Diff', content: <JobChanges job={summary} /> },
  {
    id: 'checks',
    label: 'Checks',
    content: checks.length === 0 ? none('Not run yet') : padded(<CheckList checks={checks} />),
  },
];

/** One job in full: where it is, what it did and what it was given. */
export const Job = (props: JobProps) => {
  const { isMissing, back, job } = useJob(props);
  if (isMissing) return <NotFound title="Job not found" />;
  if (job === null) return <Bar title={`Job ${props.id}`} back={back} />;
  const { name, status, meta, position, steps, item, steering, facts } = job;
  return (
    <>
      <Bar title={name} back={back} end={<JobControls {...steering} />}>
        <Chip tone={status.tone}>{status.label}</Chip>
        <span className={css.meta}>{meta.map(metaPart)}</span>
      </Bar>
      <div className={css.rail}>
        <StepRail steps={steps} job={position} />
      </div>
      <div className={css.body}>
        <div className={css.main}>
          <TurnPanel item={item} />
          <Tabs label="Job" tabs={tabsOf(job)} />
        </div>
        <div className={css.side}>
          <div className={css.message}>
            <MessageBox {...steering} to="the agent" />
          </div>
          <JobFacts {...facts} />
        </div>
      </div>
    </>
  );
};
