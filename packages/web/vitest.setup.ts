import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Vitest has no globals here, so Testing Library can't unmount what a test rendered on its own.
afterEach(cleanup);

// jsdom runs no animations. React Aria asks for them when it moves the line under the tabs.
Element.prototype.getAnimations = () => [];
