import { AskRow } from '@/jobs/AskRow/AskRow';
import { StageMatrix } from '@/jobs/StageMatrix/StageMatrix';
import { Bar } from '@/layout/Bar/Bar';

import * as css from './Dashboard.css';
import { useDashboard } from './Dashboard.hooks';

/** What needs the owner, then every job that is not finished, one table per template. */
export const Dashboard = () => {
  const { isLoaded, asks, tables } = useDashboard();
  const hasAsks = asks.length > 0;
  return (
    <>
      <Bar title="Dashboard" />
      {isLoaded && (
        <section className={hasAsks ? css.someAsks : css.noAsks} aria-labelledby="needs-you">
          <h2 className={css.heading} id="needs-you">
            Needs you
          </h2>
          {hasAsks ? (
            <ul className={css.list}>
              {asks.map(({ id, ...ask }) => (
                <li key={id}>
                  <AskRow {...ask} />
                </li>
              ))}
            </ul>
          ) : (
            <p className={css.none}>Nothing is waiting on you.</p>
          )}
        </section>
      )}
      {tables.map(({ name, ...table }) => (
        <StageMatrix key={name} {...table} />
      ))}
    </>
  );
};
