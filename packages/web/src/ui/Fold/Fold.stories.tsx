import { useState } from 'react';

import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from '../Button/Button';
import { Fold } from './Fold';

const Demo = () => {
  const [isOpen, setOpen] = useState(true);
  return (
    <>
      <Fold isOpen={isOpen}>
        <p style={{ padding: '24px 0' }}>Should the export include archived rows?</p>
      </Fold>
      <Button
        onPress={() => {
          setOpen(!isOpen);
        }}
      >
        {isOpen ? 'Shut' : 'Open'}
      </Button>
    </>
  );
};

const meta = {
  title: 'Controls/Fold',
  component: Fold,
  args: { isOpen: true, children: null },
  render: () => <Demo />,
} satisfies Meta<typeof Fold>;

export default meta;

type Story = StoryObj<typeof meta>;

export const OpenAndShut: Story = {};
