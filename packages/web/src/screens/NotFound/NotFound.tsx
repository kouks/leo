import { Bar } from '@/layout/Bar/Bar';
import { href } from '@/routes';
import { LinkButton } from '@/ui/LinkButton/LinkButton';

import * as css from './NotFound.css';

export type NotFoundProps = { readonly title?: string };

export const NotFound = ({ title = 'Page not found' }: NotFoundProps) => (
  <>
    <Bar title={title} />
    <div className={css.body}>
      <LinkButton href={href('jobs')}>Go to Jobs</LinkButton>
    </div>
  </>
);
