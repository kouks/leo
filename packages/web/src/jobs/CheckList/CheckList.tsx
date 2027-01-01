import { Button, Disclosure, DisclosurePanel } from 'react-aria-components';

import type { CheckResult } from '@leo/core/executor';

import { Chip } from '@/ui/Chip/Chip';
import { Icon } from '@/ui/Icon/Icon';

import { resultOf } from '../checkResult';
import * as css from './CheckList.css';

export type CheckListProps = {
  readonly checks: readonly CheckResult[];
  /** Whether what failed shows its output from the start. */
  readonly isOpen?: boolean;
};

const row = (check: CheckResult, isOpen: boolean) => {
  const { name, exitCode, output } = check;
  const isFailed = exitCode !== 0;
  const chip = <Chip tone={isFailed ? 'bad' : 'plain'}>{resultOf(check)}</Chip>;
  if (!isFailed || output === '')
    return (
      <div className={css.row}>
        {name} {chip}
      </div>
    );
  return (
    <Disclosure defaultExpanded={isOpen}>
      <Button slot="trigger" className={css.trigger}>
        <span className={css.name}>
          {name}
          <Icon name="chevron" />
        </span>{' '}
        {chip}
      </Button>
      <DisclosurePanel>
        <pre className={css.output}>{output}</pre>
      </DisclosurePanel>
    </Disclosure>
  );
};

/** How checks went. One that failed opens to the end of what it printed. */
export const CheckList = ({ checks, isOpen = false }: CheckListProps) => (
  <ul>
    {checks.map((check, index) => (
      <li key={index}>{row(check, isOpen)}</li>
    ))}
  </ul>
);
