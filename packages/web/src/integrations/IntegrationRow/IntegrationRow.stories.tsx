import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn, userEvent, within } from 'storybook/test';

import { LINEAR, NOTION } from '@/data/integrationsFixture';
import { fixtureStore } from '@/data/leoFixture';
import { LeoContext } from '@/data/useLeo';

import { IntegrationRow } from './IntegrationRow';

const refuse = () => Promise.resolve({ error: 'Notion is not set up yet' });

const meta = {
  title: 'Integrations/IntegrationRow',
  component: IntegrationRow,
  args: { integration: LINEAR, isOpen: false, onOpenChange: fn() },
  decorators: [
    (StoryView) => (
      <LeoContext value={{ ...fixtureStore(), changeIntegration: refuse }}>
        <div style={{ containerType: 'inline-size' }}>
          <StoryView />
        </div>
      </LeoContext>
    ),
  ],
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof IntegrationRow>;

export default meta;

type Story = StoryObj<typeof meta>;

export const On: Story = {};

export const Off: Story = { args: { integration: { ...LINEAR, isEnabled: false } } };

export const Open: Story = { args: { isOpen: true } };

/** It can't be switched on without its token. */
export const Refused: Story = {
  args: { integration: NOTION },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('switch'));
  },
};

export const Phone: Story = { ...Open, globals: { viewport: { value: 'mobile1' } } };
