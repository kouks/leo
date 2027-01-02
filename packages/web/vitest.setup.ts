import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// What jsdom leaves out: here nothing moves, and nothing has a place on the page.
Object.assign(Element.prototype, { getAnimations: () => [], scrollIntoView: () => undefined });
Object.assign(globalThis, { matchMedia: () => ({ matches: false }) });

// Vitest has no globals here, so Testing Library can't unmount what a test rendered on its own.
afterEach(cleanup);
