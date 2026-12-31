import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn, userEvent, within } from 'storybook/test';

import { Button } from '../Button/Button';
import { showToast, type ToastContent } from '../toasts';
import { Toaster } from './Toaster';

const show = (toast: ToastContent) => ({
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: 160 }}>
      <div style={{ flex: 1 }}>
        <Button
          onPress={() => {
            showToast(toast);
          }}
        >
          Show it
        </Button>
      </div>
      <Toaster />
    </div>
  ),
  play: async ({ canvasElement }: { readonly canvasElement: HTMLElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Show it' }));
  },
});

const meta = {
  title: 'Controls/Toaster',
  component: Toaster,
} satisfies Meta<typeof Toaster>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Stays for 5 seconds. */
export const WithAction: Story = show({
  text: 'Answered',
  action: { label: 'Undo', onPress: fn() },
});

/** Stays for 2.6 seconds. */
export const Plain: Story = show({ text: 'Saved · latest is r8' });
