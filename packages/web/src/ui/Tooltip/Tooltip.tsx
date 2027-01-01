import type { ReactElement } from 'react';
import { Tooltip as AriaTooltip, TooltipTrigger } from 'react-aria-components';

import * as css from './Tooltip.css';

export type TooltipProps = {
  /** Without any, it stays away. */
  readonly content: string | undefined;
  /** The control it describes. */
  readonly children: ReactElement;
};

/** Shows on hover and on keyboard focus. */
export const Tooltip = ({ content, children }: TooltipProps) => (
  <TooltipTrigger delay={300} closeDelay={0} isDisabled={content === undefined}>
    {children}
    <AriaTooltip className={css.root} offset={6}>
      {content}
    </AriaTooltip>
  </TooltipTrigger>
);
