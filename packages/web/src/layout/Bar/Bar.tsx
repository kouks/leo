import type { ReactNode } from 'react';

import { LinkButton } from '@/ui/LinkButton/LinkButton';

import * as css from './Bar.css';

export type BarProps = {
  readonly title: string;
  /** The page one level up. */
  readonly back?: { readonly href: string; readonly label: string };
  /** What is worth a word or two beside the title, such as a status. */
  readonly children?: ReactNode;
  /** The screen's actions. */
  readonly end?: ReactNode;
};

/** The top of a screen. Its title names the browser's tab too. */
export const Bar = ({ title, back, children, end }: BarProps) => (
  <header className={css.root}>
    <title>{`${title} · Leo`}</title>
    {back !== undefined && (
      <div className={css.back}>
        <LinkButton href={back.href} icon="back" label={back.label} variant="quiet" />
      </div>
    )}
    <h1 className={css.title}>{title}</h1>
    {children}
    {end !== undefined && <div className={css.end}>{end}</div>}
  </header>
);
