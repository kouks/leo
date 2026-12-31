import type { Preview } from '@storybook/react-vite';

import '../src/theme/global';

/** Axe's violations show as errors. */
const preview: Preview = {
  parameters: { a11y: { test: 'error' }, layout: 'padded' },
};

export default preview;
