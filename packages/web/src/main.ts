import { createElement, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { must } from '@leo/core/assert';

import { App } from '@/App/App';
import { createLeoStore } from '@/data/leoStore';
import { LeoContext } from '@/data/useLeo';
import '@/theme/global';

const root = must(document.getElementById('root'), 'index.html has no #root element');

// Where the finished jobs were before they became a view.
if (location.pathname === '/history') history.replaceState(null, '', '/?view=finished');

const store = createLeoStore();
store.connect();

const app = createElement(LeoContext, { value: store }, createElement(App));
createRoot(root).render(createElement(StrictMode, null, app));
