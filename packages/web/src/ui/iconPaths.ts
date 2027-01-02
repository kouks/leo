/** The icons' strokes on a 16 px square, by name. */
export const ICON_PATHS = {
  dashboard: 'M2.5 2.5H7v6H2.5zM9.5 2.5h4V6h-4zM9.5 8.5h4v5h-4zM2.5 11H7v2.5H2.5z',
  templates: 'M2.5 2.5h4v4h-4zM9.5 9.5h4v4h-4zM4.5 6.5v3a2 2 0 0 0 2 2h3',
  steps: 'M8 2.5l5.5 2.75L8 8 2.5 5.25zM2.5 8L8 10.75 13.5 8M2.5 10.75L8 13.5l5.5-2.75',
  integrations: 'M6 2v3M10 2v3M4 5h8v2.5a4 4 0 0 1-8 0zM8 11.5V14',
  history: 'M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM8 5v3.25l2 1.25',
  plus: 'M8 3v10M3 8h10',
  display: 'M2.5 5h6M11.5 5h2M2.5 11h2M7.5 11h6M10 3.5v3M6 9.5v3',
  back: 'M10 3.5L5.5 8l4.5 4.5',
  sentBack: 'M6.5 3.5L3 7l3.5 3.5M3 7h6a3.5 3.5 0 0 1 0 7H7.5',
  next: 'M6 3.5L10.5 8 6 12.5',
  send: 'M8 13V3M3.5 7.5L8 3l4.5 4.5',
  close: 'M4 4l8 8M12 4l-8 8',
  arrow: 'M3 8h10M9 4l4 4-4 4',
  chevron: 'M4 6l4 4 4-4',
  check: 'M3.5 8.5l3 3 6-7',
  agent:
    'M4 6.5h8a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1zM8 6.5V3.5M6.25 9.25v.5M9.75 9.25v.5',
  script: 'M3 4.5L6.5 8 3 11.5M8.5 11.5H13',
  gate: 'M8 2l6 6-6 6-6-6z',
  action: 'M9 2L4 9h4l-1 5 5-7H8z',
  you: 'M8 8a2.75 2.75 0 1 0 0-5.5A2.75 2.75 0 0 0 8 8zM2.75 13.5a5.25 5.25 0 0 1 10.5 0',
} as const;

export type IconName = keyof typeof ICON_PATHS;
