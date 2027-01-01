import { act, render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, expect, it, vi } from 'vitest';

import { detailOf, jobOf, messageOf } from './leoFixture';
import { stubLeo } from './leoServerFixture';
import { createLeoStore } from './leoStore';
import { LeoContext, useJobDetail } from './useLeo';

afterEach(() => {
  vi.unstubAllGlobals();
});

it('renders a job again for its own messages only', async () => {
  const leo = stubLeo({
    '/api/templates': [],
    '/api/jobs': [],
    '/api/jobs/12': detailOf({ summary: jobOf({ id: '12' }) }),
    '/api/jobs/14': detailOf(),
  });
  const renders = { '12': 0, '14': 0 };
  const Job = ({ id }: { readonly id: keyof typeof renders }) => {
    const job = useJobDetail(id);
    renders[id] += 1;
    return job === null || job === 'missing' ? 'Loading' : `${id} ${job.summary.currentStep}`;
  };
  const store = createLeoStore();
  const jobs = (['12', '14'] as const).map((id) =>
    createElement('p', { key: id }, createElement(Job, { id })),
  );
  render(createElement(LeoContext, { value: store }, jobs));
  const disconnect = store.connect();
  act(leo.open);
  await screen.findByText('12 build');
  await screen.findByText('14 build');

  const before = { ...renders };
  act(() => {
    leo.send(messageOf({ currentStep: 'checks', seq: 20 }));
  });
  screen.getByText('14 checks');
  expect(renders).toEqual({ '12': before['12'], '14': before['14'] + 1 });
  disconnect();
});
