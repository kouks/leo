import { expect, it } from 'vitest';

import { jobState } from './jobState';
import { BETWEEN, end, enter, IN_STEP, on, waits } from './jobStateFixture';

const say = (text: string) => on({ type: 'message', text });
const read = (messages: number) =>
  on({ type: 'step_event', step: 'build', event: { type: 'read', messages } });

const unread = { isRead: false };
const isRead = { isRead: true };

it('keeps what the owner says, and what of it was read', () => {
  const { messages } = jobState([...IN_STEP, say('One'), say('Two'), read(1), say('Three')]);
  expect(messages).toEqual([
    { text: 'One', ...isRead },
    { text: 'Two', ...unread },
    { text: 'Three', ...unread },
  ]);
  const { messages: all } = jobState([...IN_STEP, say('One'), say('Two'), read(1), read(1)]);
  expect(all.map((message) => message.isRead)).toEqual([true, true]);
});

it('leaves the job as it is', () => {
  const before = jobState([...IN_STEP]);
  expect(jobState([...IN_STEP, say('One')])).toEqual({
    ...before,
    messages: [{ text: 'One', ...unread }],
  });
});

it('hands on to the next step what was read, and what nobody has read', () => {
  const events = [...IN_STEP, say('One'), say('Two'), read(1), end('build', 'ok')];
  expect(jobState([...events, enter('checks')]).messages).toEqual([
    { text: 'One', ...isRead },
    { text: 'Two', ...unread },
  ]);
});

it('keeps them while the step waits', () => {
  const answered = on({ type: 'answered', answer: { choice: 'yes' } });
  const events = [...IN_STEP, say('One'), read(1), waits('build', 'human'), answered];
  expect(jobState(events).messages).toEqual([{ text: 'One', ...isRead }]);
  expect(jobState(BETWEEN).messages).toEqual([]);
});
