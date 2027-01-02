import { Dialog, DialogTrigger } from 'react-aria-components';

import { Button } from '@/ui/Button/Button';
import type { Option } from '@/ui/options';
import { Popover } from '@/ui/Popover/Popover';
import { Select } from '@/ui/Select/Select';
import { Switch } from '@/ui/Switch/Switch';
import { Toggles } from '@/ui/Toggles/Toggles';

import * as css from './DisplayMenu.css';

/** One of a few ways to show the jobs, such as what they are grouped by. */
type Setting = {
  readonly id: string;
  readonly label: string;
  readonly options: readonly Option[];
  readonly value: string;
};

export type DisplayMenuProps = {
  readonly settings: readonly Setting[];
  readonly onSetting: (id: string, value: string) => void;
  readonly isWaitingOnTop: boolean;
  readonly onWaitingOnTop: (isWaitingOnTop: boolean) => void;
  /** None where the jobs have the same columns whatever the view says. */
  readonly columns: readonly Option[];
  /** The ids of the columns that show. */
  readonly shownColumns: readonly string[];
  readonly onColumns: (shown: readonly string[]) => void;
};

const columns = ({ columns: options, shownColumns, onColumns }: DisplayMenuProps) => (
  <div className={css.columns}>
    <h3 className={css.heading}>Columns</h3>
    <Toggles label="Columns" options={options} value={shownColumns} onChange={onColumns} />
  </div>
);

/** How a view shows its jobs. Nothing here decides which jobs. */
export const DisplayMenu = (props: DisplayMenuProps) => (
  <DialogTrigger>
    <Button icon="display" variant="quiet">
      Display
    </Button>
    <Popover placement="bottom end">
      <Dialog className={css.root} aria-label="Display">
        <div className={css.settings}>
          {props.settings.map(({ id, ...setting }) => (
            <Select
              key={id}
              {...setting}
              isInline
              onChange={(value) => {
                props.onSetting(id, value);
              }}
            />
          ))}
        </div>
        <div className={css.settings}>
          <Switch
            label="Needs you on top"
            isInline
            isSelected={props.isWaitingOnTop}
            onChange={props.onWaitingOnTop}
          />
        </div>
        {props.columns.length > 0 && columns(props)}
      </Dialog>
    </Popover>
  </DialogTrigger>
);
