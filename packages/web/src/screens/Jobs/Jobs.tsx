import { AskRow } from '@/jobs/AskRow/AskRow';
import { FilterBar } from '@/jobs/FilterBar/FilterBar';
import { JobList } from '@/jobs/JobList/JobList';
import { StageMatrix } from '@/jobs/StageMatrix/StageMatrix';
import { ViewTabs } from '@/jobs/ViewTabs/ViewTabs';
import { Bar } from '@/layout/Bar/Bar';
import { href } from '@/routes';
import { LinkButton } from '@/ui/LinkButton/LinkButton';

import * as css from './Jobs.css';
import { useJobs } from './Jobs.hooks';

export type JobsProps = {
  /** The view, as the address has it: `?view=finished`. */
  readonly query: string;
};

const newJob = (
  <LinkButton href={href('newJob')} icon="plus" variant="primary">
    New job
  </LinkButton>
);

/** Every job, active or finished, as the view in the address shows them. */
export const Jobs = (props: JobsProps) => {
  const { screen } = useJobs(props);
  return (
    <>
      <Bar title="Jobs" end={newJob} />
      {screen !== null && (
        <>
          <ViewTabs {...screen.tabs} />
          <FilterBar {...screen.filters} />
          {screen.asks.length > 0 && (
            <section className={css.asks} aria-labelledby="needs-you">
              <h2 className={css.heading} id="needs-you">
                Needs you
              </h2>
              <ul>
                {screen.asks.map(({ id, ...ask }) => (
                  <li key={id}>
                    <AskRow {...ask} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          {screen.tables.map((table) =>
            'matrix' in table ? (
              <StageMatrix key={table.id} {...table.matrix} />
            ) : (
              <JobList key={table.id} {...table.list} />
            ),
          )}
          {screen.tables.length === 0 && <p className={css.none}>No jobs in this view.</p>}
        </>
      )}
    </>
  );
};
