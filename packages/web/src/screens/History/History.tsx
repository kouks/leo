import { FinishedTable } from '@/jobs/FinishedTable/FinishedTable';
import { Bar } from '@/layout/Bar/Bar';
import { Button } from '@/ui/Button/Button';

import * as css from './History.css';
import { useHistory } from './History.hooks';

/** The jobs that are over, the last to finish first. */
export const History = () => {
  const { jobs, hasMore, handleMore } = useHistory();
  return (
    <>
      <Bar title="History" />
      {jobs?.length === 0 && <p className={css.none}>No finished jobs yet.</p>}
      {jobs !== null && jobs.length > 0 && <FinishedTable jobs={jobs} />}
      {hasMore && (
        <div className={css.more}>
          <Button onPress={handleMore}>Show more</Button>
        </div>
      )}
    </>
  );
};
