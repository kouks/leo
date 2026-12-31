import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { App } from './App';

it('names the app in its heading', () => {
  render(<App />);
  expect(screen.getByRole('heading', { name: 'Leo' })).toBeTruthy();
});
