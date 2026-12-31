import { Bar } from '@/layout/Bar/Bar';

import * as css from './Expired.css';

/** Leo was started again, so it no longer knows this browser. */
export const Expired = () => (
  <>
    <Bar title="Session expired" />
    <p className={css.body}>
      Open the link that <code className={css.code}>leo serve</code> printed, or run it again for a
      new one.
    </p>
  </>
);
