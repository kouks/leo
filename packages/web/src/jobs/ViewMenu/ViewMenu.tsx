import { Dialog, Menu, MenuItem, MenuTrigger } from 'react-aria-components';

import { Button } from '@/ui/Button/Button';
import { Popover } from '@/ui/Popover/Popover';
import { item } from '@/ui/Select/Select.css';

import { NameForm } from '../NameForm/NameForm';
import * as css from './ViewMenu.css';
import { useViewMenu } from './ViewMenu.hooks';

export type ViewMenuProps = {
  readonly name: string;
  readonly onRename: (name: string) => void;
  readonly onDelete: () => void;
};

/** What the owner can do to a view of their own. Deleting asks first. */
export const ViewMenu = (props: ViewMenuProps) => {
  const menu = useViewMenu(props);
  return (
    <>
      <MenuTrigger>
        <Button ref={menu.button} icon="chevron" label="View options" variant="quiet" />
        <Popover>
          <Menu className={css.menu} aria-label="View options" onAction={menu.handleAction}>
            <MenuItem className={item} id="rename">
              Rename
            </MenuItem>
            <MenuItem className={item} id="delete">
              Delete
            </MenuItem>
          </Menu>
        </Popover>
      </MenuTrigger>
      <Popover {...menu.rename}>
        <NameForm title="Rename view" name={props.name} onSave={menu.handleRename} />
      </Popover>
      <Popover {...menu.sure}>
        <Dialog className={css.sure} aria-label="Delete view">
          <Button variant="danger" autoFocus onPress={menu.handleDelete}>
            Delete view
          </Button>
          <Button onPress={menu.handleKeep}>Keep</Button>
        </Dialog>
      </Popover>
    </>
  );
};
