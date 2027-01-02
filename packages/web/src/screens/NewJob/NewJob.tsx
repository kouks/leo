import { Bar } from '@/layout/Bar/Bar';
import { JobForm } from '@/newJob/JobForm/JobForm';

import { useNewJob } from './NewJob.hooks';

/** Starts a job. */
export const NewJob = () => {
  const { form } = useNewJob();
  return form === null ? <Bar title="New job" /> : <JobForm {...form} />;
};
