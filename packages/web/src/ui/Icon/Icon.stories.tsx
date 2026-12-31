import type { Meta, StoryObj } from '@storybook/react-vite';

import { ICON_PATHS, type IconName } from '../iconPaths';
import { Icon } from './Icon';

const meta = {
  title: 'Controls/Icon',
  component: Icon,
} satisfies Meta<typeof Icon>;

export default meta;

type Story = StoryObj<typeof meta>;

export const All: Story = {
  args: { name: 'plus' },
  render: () => (
    <ul style={{ display: 'flex', flexWrap: 'wrap', gap: 24 }}>
      {(Object.keys(ICON_PATHS) as IconName[]).map((name) => (
        <li key={name} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Icon name={name} />
          {name}
        </li>
      ))}
    </ul>
  ),
};
