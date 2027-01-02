import { DialogTrigger, Link } from 'react-aria-components';

import { Button } from '@/ui/Button/Button';
import { Popover } from '@/ui/Popover/Popover';

import { NameForm } from '../NameForm/NameForm';
import { ViewMenu } from '../ViewMenu/ViewMenu';
import * as css from './ViewTabs.css';
import { useViewTabs } from './ViewTabs.hooks';

type ViewTab = {
  readonly id: string;
  readonly name: string;
  readonly href: string;
  /** How many jobs it shows. */
  readonly count?: number | undefined;
};

export type ViewTabsProps = {
  /** Leo's views, which stay as they are. */
  readonly builtIn: readonly ViewTab[];
  /** The owner's. */
  readonly saved: readonly ViewTab[];
  /** The id of the view on screen. */
  readonly current: string;
  readonly onCreate: (name: string) => void;
  /** Both are about the view on screen. */
  readonly onRename: (name: string) => void;
  readonly onDelete: () => void;
};

const link = ({ name, href, count }: ViewTab, isCurrent: boolean) => (
  <Link className={css.link} href={href} {...(isCurrent && { 'aria-current': 'page' })}>
    {name}
    {count !== undefined && (
      <>
        {' '}
        <span className={css.count}>{count}</span>
      </>
    )}
  </Link>
);

/** The views to choose from, each with an address of its own. */
export const ViewTabs = (props: ViewTabsProps) => {
  const { list } = useViewTabs(props);
  const { builtIn, saved, current, onCreate, onRename, onDelete } = props;
  return (
    <nav className={css.root} aria-label="Views">
      <ul className={css.list} ref={list}>
        {builtIn.map((view) => (
          <li key={view.id} className={css.tab}>
            {link(view, view.id === current)}
          </li>
        ))}
        {saved.map((view, index) => (
          <li key={view.id} className={index === 0 ? css.firstOwn : css.tab}>
            {link(view, view.id === current)}
            {view.id === current && (
              <ViewMenu name={view.name} onRename={onRename} onDelete={onDelete} />
            )}
          </li>
        ))}
        <li className={css.tab}>
          <DialogTrigger>
            <Button icon="plus" label="New view" variant="quiet" />
            <Popover>
              <NameForm title="New view" onSave={onCreate} />
            </Popover>
          </DialogTrigger>
        </li>
      </ul>
    </nav>
  );
};
