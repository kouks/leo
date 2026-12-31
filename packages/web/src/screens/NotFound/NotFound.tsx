import { Bar } from '@/layout/Bar/Bar';
import { href } from '@/routes';
import { LinkButton } from '@/ui/LinkButton/LinkButton';

import * as css from './NotFound.css';

export const NotFound = () => (
  <>
    <Bar title="Page not found" />
    <div className={css.body}>
      <LinkButton href={href('dashboard')}>Go to the dashboard</LinkButton>
    </div>
  </>
);
