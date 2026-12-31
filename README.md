# Leo

A personal tool that runs software development loops with Claude Code agents and shows them in a web UI. Start a job from a template, agents carry it through its steps, and Leo stops for you only when a decision is yours.

Named after a border collie who makes sure everything is in its place and behaves.

Nothing works yet: the repository is set up, and [docs/PLAN.md](docs/PLAN.md) says what comes next.

## Getting started

You need [pnpm](https://pnpm.io) 11. It downloads the right Node version itself.

```bash
pnpm install
pnpm test
pnpm dev      # the web UI
```

## Layout

| Path                    | What it holds                                 |
| ----------------------- | --------------------------------------------- |
| `packages/core`         | Types, template validation, engine, event log |
| `packages/runner`       | Runs agents and scripts                       |
| `packages/integrations` | GitHub, Linear and Notion                     |
| `packages/server`       | HTTP API, event stream, inbox                 |
| `packages/web`          | The React UI                                  |
| `CLAUDE.md`             | Architecture and conventions                  |
