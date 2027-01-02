# Leo

A personal tool that runs software development loops with Claude Code agents and shows them in a web UI. A job starts from a template, agents carry it through steps, and Leo stops for the owner only when a decision is theirs. One TypeScript monorepo: an engine, a runner for agents and scripts, integrations, a local server and a React UI.

`docs/PLAN.md` is the brief: the domain model, the engine, isolation, the screens and the milestones. Read the parts your task touches before starting. This file has the conventions every task needs. When a convention changes, update the nearest `CLAUDE.md` in the same commit.

**State:** milestones 1 to 6 of the plan are done: `packages/core` runs a template with fake steps, `pnpm leo run` shows it, and `pnpm leo serve` serves the web UI with the Jobs and Job screens. `--fake` fills it with made-up jobs. `pnpm leo start` starts a real job, whose agents and scripts run in Docker and reach only the hosts in `docker/proxy/allowlist`. Gate steps, Open PR and Watch CI are skipped with their first outcome. Agents and human steps ask the owner and wait, and the Job screen takes the answer, messages an agent, and pauses or stops a job. At the plan's usage limit jobs pause, and go on by themselves at the reset. The Integrations screen sets GitHub, Linear and Notion up and switches them on, and the New job screen starts a job from what they have: a ticket, pages and a repository.

## Where the rest is

| File                     | What it holds                                                    |
| ------------------------ | ---------------------------------------------------------------- |
| `docs/PLAN.md`           | What Leo is and how it gets built, milestone by milestone        |
| `packages/web/CLAUDE.md` | Components, styling, accessibility and copy                      |
| `packages/*/CLAUDE.md`   | A package's own conventions, added once it has some worth a file |

What Leo keeps is outside the repository, in `~/.leo` or the folder `LEO_HOME` names: its database, a folder per job that runs without Docker (`jobs/<id>/`, with its clone in `work`; in Docker a job has two volumes instead, until it is over), Leo's own copies of the repositories (`mirrors/`), the Claude token (`claude-token`), the link of the Leo that runs (`link`), and later settings. One Leo uses it at a time.

## Rules

From the plan. A change that breaks one needs the owner's word first.

1. **Modular layers.** Integration → Step → Template → Job, each built only from the one below. Packages and UI components follow the same idea.
2. **Code owns the loop.** Plain TypeScript decides what happens next. An agent does the work inside one step and reports an outcome.
3. **Agents hold no secrets except their own Claude token.** Linear, Notion and GitHub tokens stay in the engine, and engine code makes every write to an outside service.
4. **Local and personal.** One owner, one machine, the owner's Claude subscription. The server binds to `127.0.0.1`. Never set `ANTHROPIC_API_KEY`: it takes precedence over the subscription and bills separately.
5. **Quiet UI.** Minimal labels, and no helper sentences unless a control is unusable without one.
6. **No state lives only in memory.** Every transition is one appended event, and a job is rebuilt from its log.
7. **Leo never merges.** A safe change becomes a pull request, a sensitive one waits for the owner.

## Sources of truth

- **What to build:** `docs/PLAN.md`. When the code proves it wrong, fix the plan in the same pull request and say so there.
- **Work:** Linear, team **LEO** (`linear.app/kx-abacus/team/LEO`). Each ticket has Goal, Steps, Done when and Spec.
- **The Agent SDK and Claude Code:** the docs linked at the end of the plan. They change often, so read the current page before relying on an option the plan names. The plan lists what was checked by hand and what never ran.

Where this file and the plan's sketches differ, this file wins: Node is 24, not 20+, and types are written with `type`, not `interface`.

## Commands

Keep the list in step with `package.json`.

```bash
pnpm install              # pnpm runs scripts on Node 24 (devEngines.runtime); `nvm use` for a bare shell
pnpm leo serve            # Leo on port 5360 (`--port <n>`); open the link it prints. Needs `pnpm build` and `pnpm docker:build` once
pnpm leo serve --fake     # the same with made-up jobs that move by themselves, kept nowhere
pnpm leo serve --no-docker  # agents and scripts run on this computer with your own rights, not in containers
pnpm leo token            # saves the Claude token that `claude setup-token` prints; real jobs need it
pnpm leo start <template> --repo <folder> --task <file>  # a real job, on the Leo that runs
pnpm dev                  # the web UI with live reload, on a running `leo serve`: open its link first
pnpm leo run <template> --fake <scenario>  # a job with fake steps; `--db <path>` keeps it
pnpm build                # every package, then the web into packages/web/dist
pnpm storybook            # the components' workshop, on port 6006
pnpm storybook:build      # Storybook into packages/web/storybook-static (CI builds it)
pnpm lint                 # ESLint, zero warnings allowed
pnpm format               # Prettier write  (format:check in CI)
pnpm typecheck            # tsc -b across the workspace, tools last
pnpm test                 # Vitest: every package, plus tools
pnpm test:coverage        # core's tests again, with coverage; fails if packages/core drops below 90%
pnpm docker:build         # the images `leo-agent` and `leo-proxy`. Again after a change in `docker/`
pnpm docker:fake          # the same with a stand-in for Claude, for the end-to-end tests
pnpm test:docker          # the tests that need a Docker daemon, those images and the internet
pnpm test:e2e             # builds the images and the web, then Playwright and axe on a running Leo (`pnpm exec playwright install chromium` once)
pnpm smoke:agent          # one real agent step in a temporary folder, on the owner's subscription: not in CI
pnpm deps:audit           # known vulnerabilities in the dependencies (fails on high or critical)
pnpm commit:check <file>  # Conventional Commits and Linear ID check (`--text "…"` for a string)
pnpm branch:check         # the current branch name against the Linear pattern
```

Before you call any change done, run `pnpm lint && pnpm typecheck && pnpm test`, and `pnpm test:e2e` if it touches the server or the web.

## Toolchain and version pins

| Tool       | Version                                                                     | Notes                                                                         |
| ---------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Node       | 24 LTS                                                                      | Pinned in `package.json#devEngines.runtime`; `.nvmrc` matches.                |
| pnpm       | 11                                                                          | `pnpm-workspace.yaml` blocks new releases for 24 h and all install scripts.   |
| TypeScript | **`~6.0` (pinned)**                                                         | `latest` is 7.x, but typescript-eslint supports `<6.1`. Don't bump the major. |
| Agent SDK  | 0.3.358 (exact)                                                             | In `runner`. Any release can break it: bump by hand, then `pnpm smoke:agent`. |
| Build      | Vite 8 (web), `tsc -b` (packages)                                           |                                                                               |
| React      | 19                                                                          | No React Compiler; see `packages/web/CLAUDE.md`.                              |
| Styling    | vanilla-extract                                                             |                                                                               |
| Workshop   | Storybook 11                                                                | `packages/web/.storybook`, with the a11y addon.                               |
| Lint       | ESLint 10 flat config, typescript-eslint, import-x, check-file, react-hooks |                                                                               |
| Tests      | Vitest 5, Testing Library, Playwright 1, axe                                | Components run in jsdom, the whole app in a browser.                          |

Add a dependency to the package that uses it, when it first uses it. pnpm lets a package import only what its own `package.json` or the root's lists, which is what keeps React out of `core` and the Agent SDK in `runner`.

## Directory map

```
packages/
  core/           types, template validation, engine, event log; src/assert.ts, the shared assert module
  runner/         Agent SDK wrapper, Docker launcher, script runner
  integrations/
    sdk/          helpers for writing an integration
    github/  linear/  notion/
  server/         HTTP API, event stream, inbox; puts the engine, runner and integrations together
  web/            React UI
steps/            the built-in steps as YAML, one file per step, named after its id
templates/        the built-in templates as YAML
docker/           `agent/`, the image that agents and scripts run in, and `proxy/`, their one way out
tests/e2e/        end-to-end tests of the running app
tools/            architecture test, ESLint config test, git checks
eslint/           ESLint config modules, composed by eslint.config.ts
docs/PLAN.md      the build plan
.github/          workflows, Dependabot, the shared setup action
```

### Layering

`LAYERS` in `eslint/rules/layers.ts` says what each package may import. The `architecture/layers` lint rule enforces it on imports, and the architecture test on each `package.json` and `tsconfig.json`.

| Package                                     | May import                      |
| ------------------------------------------- | ------------------------------- |
| `core`                                      | nothing                         |
| `runner`                                    | `core`                          |
| `integrations-sdk`                          | `core`                          |
| `integrations-github`, `-linear`, `-notion` | `integrations-sdk`              |
| `server`                                    | everything but `web`            |
| `web`                                       | types from `core`, and `assert` |

- **The `Integration` type belongs in `core`,** since template validation needs it. `integrations/sdk` builds on it, and an integration sees only the SDK.
- **Adding an integration must not touch the engine.** It gets a folder, a layer, a line in the root `tsconfig.json`, and one in `packages/server/src/integrations/builtIn.ts`. It is made with `defineIntegration`, gets its config with each call, and reads no environment variables. Mark each token in its `configSchema` with `secret`: Leo never shows those again.
- **Git runs in `packages/server/src/git/mirror.ts` only,** and on Leo's mirror, never in a job's clone: an agent can change what git does there. It reaches a server only to fetch a repository that an integration names. Lint bans `child_process` in the rest of the server.
- **What the server tells the web** is typed in `packages/core/src/api.ts` and made from the event log in `packages/server/src/api/`. It holds what a screen shows: no prompts, step definitions or tokens.
- **`web` runs in a browser and `core` on Node,** so the web imports core's types only (`import type`).
- **Names:** a package is `@leo/` and its folder, `/` written as `-`: `packages/integrations/github` is `@leo/integrations-github`.
- **Imports:** `@leo/<package>/<file>` across packages. Inside a package, `@/…` for anything outside the current folder; relative paths for siblings and at most one level up (`../`). `../../` is banned.
- **Packages are consumed from source.** `package.json#exports` points at `src`, `tsc -b` emits declarations only, and Vite and Vitest resolve `@/…` from the importing file's own package (`resolve.tsconfigPaths`).
- **`tools/` and `eslint/` run on Node directly** (type stripping, no build), so they import with the `.ts` extension, and `tools/` reaches `eslint/` as `#eslint/…`.

## TypeScript

- `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `noImplicitOverride`, `noImplicitReturns`, `noPropertyAccessFromIndexSignature`, no unused locals or parameters.
- **Banned:** `any`, `enum` (use `as const` objects and unions), non-null `!` (use `must()` / `invariant()` from `@leo/core/assert`), object-literal type assertions.
- Use `type`, not `interface`. Use `import type` for type-only imports. Exhaustive `switch`es end in `assertNever(x)`.
- Arrow functions with named exports. No `index.*` files, no barrels, no default exports (except config files and story `meta`).
- Prefer `readonly` arrays and fields for data that crosses module boundaries.
- Check outside data (YAML, HTTP) where it comes in, with a strict Zod schema annotated `z.ZodType<T>`. The hand-written type `T` stays the source of truth. YAML goes through `readYaml`.
- `exactOptionalPropertyTypes` clashes with some library props. Pass the type the library wants; don't cast.

## Size and complexity limits

These are lint **errors**. Don't use `eslint-disable` to get around them.

| Rule                  | Limit                                |
| --------------------- | ------------------------------------ |
| Lines per file        | 150 (300 for tests, 200 for stories) |
| Lines per function    | 40 (no limit in tests)               |
| Cyclomatic complexity | 8                                    |
| Nesting depth         | 3                                    |
| Parameters            | 3; use an options object beyond that |
| Nested callbacks      | 3                                    |

Split long files by concern, extract helpers, and use early returns and lookup tables.

## Lint and the architecture test

- **ESLint** config is split across `eslint/` modules, composed in `eslint.config.ts`:
  - `base`: typescript-eslint strict and stylistic (type-checked), react-hooks, import-x (`no-default-export`, `no-cycle`), `func-style: expression`, strict `no-irregular-whitespace`.
  - `limits`, `naming` (check-file: no `index` files, PascalCase `.tsx`, camelCase `.ts`, hooks and stories only in component folders), `boundaries` (`architecture/layers`, the web's imports and colours, processes in the server), `syntax` (shared option lists), `files` (shared globs), `rules/` (our own rules).
- **Gotcha:** if two config blocks set `no-restricted-syntax` (or `@typescript-eslint/no-restricted-imports`) on the same file, the later one replaces the earlier. Every block that sets one must spread `BASE_SYNTAX` / `BASE_RESTRICTED_IMPORTS` from `eslint/syntax.ts`.
- **`tools/eslint/eslintConfig*.test.ts`** lint virtual files against the real config: every banned pattern must error and well-formed code must pass. When you add a rule, add a case.
- **The architecture test** (`tools/architecture/`) enforces what lint can't: package names, the layers in each `package.json` and `tsconfig.json`, component folder contents, `X.tsx` exporting only `X`/`XProps` and calling only `useX`, and one Node version.

## Testing

- **Vitest**, one project per package (the integrations share one), plus `tools`. Tests sit beside the code as `foo.test.ts`. One that needs a Docker daemon is a `foo.docker.test.ts`, which only `pnpm test:docker` runs. Coverage of `packages/core` must stay at or above 90%.
- **The engine is tested with fake executors** behind the `StepExecutor` interface, never a real agent or a real service.
- **A test must be able to fail.** Change what it checks and watch it go red before trusting it.
- **End-to-end tests** (`tests/e2e/*.spec.ts`, Playwright) use Leo as the owner does: `leo serve` as its own process, the built web UI and a browser, on a desktop and a phone.
  - A ticket that adds something the owner relies on adds its end-to-end test, as complete as it can be: no mocks between the browser and the database. Only agents are fake, since a real one uses the owner's subscription. Their containers are real.
  - A real job's agents are played by `tests/e2e/fakeClaude.ts`, in an image of its own that `LEO_AGENT_IMAGE` names, or on the host by `LEO_CLAUDE_PATH`. The containers, the Agent SDK, the clone, git and the checks are real. `tests/e2e/bin/gh` stands in for the GitHub CLI, and `fakeServices.ts` for Linear and Notion.
  - `leoTest.ts` has the fixtures. `leo` is a Leo with an empty data folder of its own, and `ownersPage` a page signed in to it, which fails the test on any error in the browser's console. Each screen gets `expectAccessible`.
- **Component tests** (`Foo.test.tsx`): query by role and name, as a user finds things.

## Linear, branches and pull requests

- **One ticket, one pull request.** Before starting, read the ticket and its blockers. If the work outgrows one PR, split the ticket in Linear first (sub-issues) and branch from the sub-issue. Work with no ticket gets one first, with the same template (Goal, Steps, Done when, Spec).
- **Branch names:** `<type>/leo-<n>-<short-topic>`, lower case, words joined by hyphens: `feat/leo-14-event-log`. The ID links the branch and its PR to the ticket.
- **Commits:** Conventional Commits with the ticket as scope: `type(LEO-n)!: summary`, imperative, lower-case summary, header at most 72 characters. Types: `feat`, `fix`, `perf`, `refactor`, `style`, `test`, `docs`, `build`, `ci`, `chore`, `revert`. `!` marks a breaking change. The commit-msg hook fills in `(LEO-n)` from the branch name when the scope is missing, and refuses a scope that names another ticket.
- **Pull request titles** follow the same format. Pull requests are squash-merged, so the title becomes the commit on `main`. The body ends with `Closes LEO-n`.
- The patterns `tools/git/` checks:

  ```
  branch  ^(feat|fix|perf|refactor|style|test|docs|build|ci|chore|revert)/leo-[1-9][0-9]*-[a-z0-9]+(-[a-z0-9]+)*$
  header  ^(feat|fix|perf|refactor|style|test|docs|build|ci|chore|revert)\(LEO-[1-9][0-9]*\)!?: [a-z].*$   (≤ 72 characters)
  ```

- **Finish a ticket by shipping it:** commit, push the branch and open its pull request without asking. Merging is the owner's.
- **Stack pull requests** when starting a ticket while earlier ones are still open: branch from the newest open branch and open the PR against it. Once the one below is squash-merged, rebase onto `main` and retarget.
- **Exempt from the ID rules:** Dependabot's branches and its `chore(deps)` pull requests. Nothing else.
- **Don't commit to `main` directly.** lefthook: pre-commit runs Prettier and ESLint on staged files; commit-msg checks (and fills in) the message; pre-push checks the branch name, then runs typecheck and tests. Don't bypass hooks with `--no-verify`.

## CI (GitHub Actions)

- `ci.yml`, on every pull request and push to `main`: `checks` (format, lint, typecheck, tests, core's coverage, build, Storybook's build), `docker` (builds the image and runs `pnpm test:docker`) and `e2e` (the end-to-end tests; a failed run uploads the Playwright report and traces).
- `pull-request-title.yml` checks the title and its ticket ID against the branch.
- `audit.yml`: `pnpm deps:audit` on pull requests, pushes to `main` and weekly. Fails on high or critical.
- **Dependabot**: npm, weekly, minor and patch only, grouped into one pull request, and only for releases a week old. Majors are done by hand.
- `.github/actions/setup` is the shared setup. Action versions are pinned to major tags; bump them together.

## Gotchas

- **TS 7:** `pnpm add -D typescript` installs 7.x. Keep the `~6.0` pin until typescript-eslint supports it.
- **The Agent SDK and the image go together.** A bump of the SDK also bumps Claude Code in `docker/agent/Dockerfile`, to the `claudeCodeVersion` in the SDK's `package.json`. A test compares them.
- **Plain Node can't run a package.** It doesn't resolve `@/…` or imports without an extension. Run a script that imports one with `node tools/run.ts <script> [args]`, as `pnpm leo` does.
- **A package's `tsconfig.json` keeps its `references`, even empty.** Without them `tsc -b` fails on a package that has no source files.
