# The web UI

The React app in `packages/web`. The root `CLAUDE.md` has what every task needs, and the UI section of `docs/PLAN.md` the six screens.

- **Components:** each in its own PascalCase folder, holding only:

  ```
  Foo/
    Foo.tsx            view only: calls useFoo() once, renders JSX
    Foo.hooks.ts       exports exactly one hook: useFoo()   (only if Foo has logic)
    Foo.css.ts         vanilla-extract styles
    Foo.test.tsx       component tests (if needed)
    Foo.stories.tsx    Storybook stories
  ```

  - `Foo.tsx` exports `Foo` (and optionally `type FooProps`) and nothing else, and calls no hook but `useFoo()`.
  - All logic goes in `useFoo()`: state, effects, handlers, derived values. It returns a view-model object with named fields, not a tuple.
  - Event props are `onX`; handlers are `handleX`. Booleans start with `is`, `has` or `can`.
  - Display helpers are pure functions in camelCase modules beside the component folders.

- **Where they go:** `src/ui/` has the controls any screen may use, `src/jobs/` what shows a job, `src/integrations/` what shows an integration, `src/newJob/` the form that starts a job, `src/layout/` the frame around a screen, and `src/screens/` one component per page. `src/data/` talks to the server and has no components. Storybook is the source of truth for how they look.
- **`docs/design/` does not exist.** Tickets name artboards and `leo.css` classes there, from the owner's private canvas, which stays out of this public repository. Take the look from Storybook and a screen's contents from the ticket and the plan.
- **Pages:** `src/routes.ts` has every path. Write addresses with `href('job', id)`, and use React Aria's `Link` or our `LinkButton`: `App` makes both change the page without a reload. A plain `<a>` reloads it. `navigation.ts` changes the page, and `cameFrom()` says which one it was before. A new screen gets a line in `screenOf` (`App.tsx`) and its link in `Nav`.
- **References are links.** Whatever names something with its own page, in Leo or outside it, links there: a `Pill` where it stands on its own, a `TextLink` inside a line or a table.
- **Shared pieces first.** Screens are built from shared components (a step chip, step cards, an inbox item, a job row). Design each in Storybook before a screen uses it.
- **Stories stay true to the app.** A change to a component or to what the server sends updates, in the same pull request, every story that shows it, the screens' (`Screens/…`) too: look at them, don't only build them. A screen has a story per state the owner can meet, and a story of a state that no longer exists goes.
- **Hooks orchestrate; they don't compute.** No React Compiler: don't add `useMemo`, `useCallback` or `memo` for performance; use them only for a stable identity, with a comment saying why.
- **The web decides nothing about a job.** It sends commands to the server and draws what comes back. What the owner can do to a job now, and why not, comes with the job (`controls`), and a refusal shows in a toast in the server's own words (`useSteering`).
- **Data:** one store outside React loads everything once and then follows `/api/events`. A screen reads it in its own hook, through the hooks in `src/data/useLeo.ts`; nothing else calls `fetch`. Stories and tests put a `LeoContext` with a `fixtureStore({ … })` from `leoFixture.ts` around the component. `leoServerFixture.ts` stands in for the server where the store itself is tested.
- **Undo is a delayed send.** Leo can't take back what it was told, so the web waits with an answer until its toast is gone (`onEnd` in `ui/toasts.ts`), and sends it at once when the owner leaves the screen or hides the page.
- **React Aria Components** for anything with behaviour. Style its states with its data attributes (`[data-pressed]`, `[data-focus-visible]`, `[data-hovered]`, `[data-disabled]`). Never pass `isInvalid={false}` (lint).
- **Styling:** vanilla-extract. Raw colours (`#hex`, `rgb()`, `hsl()`) are banned outside `src/theme/` (lint). The theme holds:
  - `Theme.css.ts`: the tokens as CSS variables, named by role (`ink`, `wait`), never by hue. Their values are in `tokens.ts`.
  - `text.ts`: the type scale, to spread into a style: `style({ ...text.label, marginTop: 4 })`.
  - `motion.ts`: `REDUCED_MOTION`. The base styles already stop transitions that move things. A component stops its own keyframes and transforms, and may fade instead (`Fade.css.ts`).
  - `ring.ts`: the focus ring, for a control that draws it somewhere else than on the focused element.
  - `canvas.ts`: the dotted ground that a template's steps stand on.
  - `global.ts`: the fonts and base styles, which the app and Storybook load once.
- **Form controls** take `FieldProps` (`src/ui/field.ts`) and put their control in `Field`, which draws the label, the error and the note. They are controlled: a `value` and an `onChange`.
- **Accessibility:** everything keyboard-operable with a visible focus ring; colour never the only signal, so a job waiting for the owner says so in more than orange; a control can't be disabled without saying why (`disabledReason`, which shows as its tooltip). The a11y addon shows axe's violations on every story.
- **A new screen** gets an end-to-end test in `tests/e2e` with real data from a running server; see Testing in the root `CLAUDE.md`.
- **Copy:** minimal labels, sentence case, no exclamation marks. No helper sentences or captions unless a control is unusable without one. Buttons start with a verb and say exactly what happens.
