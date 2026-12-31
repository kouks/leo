import type { StorybookConfig } from '@storybook/react-vite';

/** Storybook builds with the web's own Vite config: React and vanilla-extract. */
const config: StorybookConfig = {
  framework: '@storybook/react-vite',
  stories: ['../src/**/*.stories.tsx'],
  addons: ['@storybook/addon-a11y'],
  core: { disableTelemetry: true },
};

export default config;
