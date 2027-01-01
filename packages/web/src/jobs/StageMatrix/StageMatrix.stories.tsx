import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent } from 'storybook/test';

import { ticketOf } from '@/data/leoFixture';

import type { StageJob } from '../stages';
import { StageMatrix } from './StageMatrix';

const job = (
  status: StageJob['status'],
  currentStep: string,
  rest: Pick<StageJob, 'number' | 'name' | 'statusLabel'>,
): StageJob => ({
  ...rest,
  status,
  currentStep,
  id: String(rest.number),
  source: ticketOf(`LIN-${470 + rest.number}`),
  updated: `${rest.number} min`,
  href: `#jobs/${rest.number}`,
});

const step = (key: string, name: string) => ({ key, name });

const meta = {
  title: 'Jobs/StageMatrix',
  component: StageMatrix,
  args: {
    title: 'Implement a feature',
    href: '#templates/implement-feature',
    steps: [
      step('spec', 'Spec'),
      step('build', 'Build'),
      step('checks', 'Checks'),
      step('review', 'Review'),
      step('evaluate', 'Evaluate'),
      step('your_review', 'Your review'),
      step('open_pr', 'Open PR'),
      step('watch_ci', 'Watch CI'),
    ],
    end: <a href="#edit">Edit</a>,
    jobs: [
      job('waiting', 'spec', { number: 14, name: 'CSV export', statusLabel: 'Question' }),
      job('running', 'build', { number: 12, name: 'Login rate limit', statusLabel: 'Working' }),
      job('waiting', 'your_review', { number: 11, name: 'Dark mode', statusLabel: 'Review' }),
      job('running', 'watch_ci', { number: 9, name: 'Invoice footer', statusLabel: 'Working' }),
      job('paused', 'checks', { number: 8, name: 'Search bug', statusLabel: 'Paused' }),
      job('failed', 'review', { number: 7, name: 'Password reset', statusLabel: 'Failed' }),
      job('done', 'watch_ci', { number: 6, name: 'Team invites', statusLabel: 'Done' }),
    ],
  },
} satisfies Meta<typeof StageMatrix>;

export default meta;

type Story = StoryObj<typeof meta>;

export const EveryState: Story = {};

export const RowFocused: Story = {
  play: async () => {
    // The template and its "Edit" come first.
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
  },
};

export const NoJobs: Story = { args: { jobs: [] } };

/** The table scrolls in its own box. */
export const Narrow: Story = {
  decorators: [
    (StoryView) => (
      <div style={{ width: 480 }}>
        <StoryView />
      </div>
    ),
  ],
};
