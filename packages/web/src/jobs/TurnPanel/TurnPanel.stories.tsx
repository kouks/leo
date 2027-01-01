import type { Meta, StoryObj } from '@storybook/react-vite';

import { APPROVAL, itemOf, PERMISSION } from '@/data/askFixture';
import { fixtureStore } from '@/data/leoFixture';
import { LeoContext } from '@/data/useLeo';
import { Toaster } from '@/ui/Toaster/Toaster';

import { TurnPanel } from './TurnPanel';

/** Answer, and it shuts. Undo opens it again. */
const meta = {
  title: 'Jobs/TurnPanel',
  component: TurnPanel,
  args: { item: itemOf() },
  parameters: { layout: 'fullscreen' },
  decorators: [
    (StoryView) => (
      <LeoContext value={fixtureStore()}>
        <StoryView />
        <p style={{ flex: 1, minHeight: 120, padding: 24 }}>The rest of the page</p>
        <Toaster />
      </LeoContext>
    ),
  ],
} satisfies Meta<typeof TurnPanel>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Question: Story = {};

export const Hints: Story = {
  args: {
    item: itemOf({
      kind: 'question',
      takesText: true,
      prompt: 'How should people sign in?',
      choices: [
        {
          id: 'link',
          label: 'Email link',
          hint: 'Nothing to remember, but it needs a mail server',
        },
        {
          id: 'password',
          label: 'Password',
          hint: 'Works offline, and we have to store it safely',
        },
      ],
    }),
  },
};

export const Permission: Story = { args: { item: itemOf(PERMISSION) } };

/** A command of several lines, and one line that is longer than the panel. */
export const LongCommand: Story = {
  args: {
    item: itemOf({
      ...PERMISSION,
      code: `cat > notes.txt <<'EOF'\n${'one-long-word-'.repeat(20)}\nEOF`,
      choices: PERMISSION.choices.filter(({ id }) => id !== 'always'),
    }),
  },
};

export const Approval: Story = { args: { item: itemOf(APPROVAL) } };

export const Phone: Story = { globals: { viewport: { value: 'mobile1' } } };
