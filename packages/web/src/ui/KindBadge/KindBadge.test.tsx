import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { KindBadge } from './KindBadge';

it.each([
  ['agent', 'agent'],
  ['human', 'you'],
] as const)('calls a step of type %s "%s"', (type, name) => {
  render(<KindBadge type={type} />);
  expect(screen.getByRole('img', { name })).toBeTruthy();
});
