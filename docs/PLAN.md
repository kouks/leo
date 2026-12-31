# Leo: build plan

Leo is a personal tool that runs software development loops with Claude Code agents and shows them in a web UI. You start a job from a template (for example "Implement a feature" from a Linear ticket), agents carry it through steps, and Leo stops for you only when a decision is yours.

Named after a border collie who makes sure everything is in its place and behaves.

This file is the brief for the coding session. Start with "First session" at the end.

## Rules

1. **Modular layers.** Integration → Step → Template → Job. Each layer is built only from the one below it. The same holds for code packages and UI components.
2. **Code owns the loop.** Plain TypeScript decides what happens next. Agents only do the work inside one step and report an outcome.
3. **Agents hold no secrets except their own Claude token.** Linear, Notion and GitHub tokens stay in the engine. Every write to an outside service is done by engine code, never by an agent.
4. **Local and personal.** Runs on the owner's machine with the owner's Claude subscription. No multi-user features, no offering Claude login to anyone else.
5. **Quiet UI.** Minimal labels. No helper sentences or explanatory captions unless a control is unusable without one.

## Stack

- TypeScript everywhere, Node 20+, pnpm workspaces.
- Agents: `@anthropic-ai/claude-agent-sdk` (checked against 0.3.358). Patch releases can break things, so pin the version.
- State: SQLite (append-only event log plus current-state tables).
- Server: small HTTP API plus one event stream (SSE or WebSocket) for live updates.
- UI: React, with React Flow for the template graph.
- Isolation: Docker, one container per agent step.

## Domain model

### Integration

A module that connects one outside service. It can be switched on or off. Adding a new one must not require touching the engine.

```ts
interface Integration {
  id: string; // "linear"
  inputs: InputType[]; // things a job can take as input: ticket, project
  tools: AgentTool[]; // read-only helpers an agent step may be given: search, read
  actions: Action[]; // writes the engine can perform: comment, set status
  configSchema: JSONSchema; // tokens and settings, stored by the engine
}
```

- An `InputType` knows how to resolve a reference (for example `LIN-482`) and snapshot it to a Markdown file.
- An `AgentTool` is exposed to agents as an in-process SDK tool (`createSdkMcpServer`), so it executes in the engine and the agent only sees the result.
- An `Action` is callable only from `action` steps.

First three integrations:

| Integration | Inputs                   | Tools               | Actions                    | How                               |
| ----------- | ------------------------ | ------------------- | -------------------------- | --------------------------------- |
| GitHub      | repository, pull request | read file           | open PR, watch CI, comment | `gh` CLI                          |
| Linear      | ticket, project          | search, read ticket | comment, set status        | Linear API with an API key        |
| Notion      | page                     | search, read page   | none yet                   | `ntn` CLI with `NOTION_API_TOKEN` |

Linear also hosts a read-only MCP endpoint (`https://mcp.linear.app/mcp/readonly`, accepts an API key as a bearer token). Treat it as an optional alternative for the Linear tools; verify against Linear's docs before using it.

### Step

The reusable block templates are made of. Steps live in their own library and have their own editor.

| Type     | Does                                               | Configured by                         |
| -------- | -------------------------------------------------- | ------------------------------------- |
| `agent`  | Runs one Claude session                            | model, instructions, access, outcomes |
| `script` | Runs a shell command in a container without tokens | command, outcome per exit code        |
| `gate`   | Evaluates fixed rules in engine code               | rules, optional second-opinion agent  |
| `action` | Calls one integration action                       | integration, action, parameters       |
| `human`  | Waits for the owner                                | prompt, outcomes                      |

Agent step fields:

- `instructions`: either a system prompt or a reference to a skill.
- `access.integrations`: per integration `off`, `read` or `read-write`. Read-write still means the agent requests and the engine performs.
- `access.mcpServers`: extra MCP servers. Prefer wrapping them in the engine; a server configured directly on an agent puts its token in the agent's container.
- `access.commands`: allowed shell commands.
- `outcomes`: the named results the step can end with, for example `ok`, `changes`. A question is not an outcome: it goes to the inbox while the step runs. Enforced with the SDK's structured output (`outputFormat` with a JSON schema).

**Tags.** Every saved edit of a step creates a new revision. Tags are named pointers to revisions. A template refers to a step as `name@tag`, and the tag defaults to `latest`, which always points at the newest revision. So today every template picks up step edits automatically, and pinning can be added later without a data migration.

### Template

```yaml
name: implement-feature
title: Implement a feature
inputs:
  ticket: { type: linear.ticket, required: true }
  docs: { type: notion.page, many: true }
  repo: { type: github.repository, required: true }
limits: { max_rounds: 3, step_timeout_min: 30 }
steps:
  spec: { use: spec@latest, next: { ok: build } }
  build: { use: build@latest, next: { ok: checks } }
  checks: { use: checks@latest, next: { pass: review, fail: build } }
  review: { use: review@latest, next: { ok: evaluate, changes: build } }
  evaluate: { use: evaluate@latest, next: { safe: open_pr, sensitive: your_review } }
  your_review: { use: your-review@latest, next: { approve: open_pr, changes: build } }
  open_pr: { use: open-pr@latest, next: { ok: watch_ci } }
  watch_ci: { use: watch-ci@latest, next: { pass: done, fail: build } }
```

A template only arranges steps, wires each outcome to the next step, and sets limits. Everything inside a step belongs to the step. Validate on save: every outcome is wired, every target exists, every input type comes from an enabled integration.

`max_rounds` is shared by all send-backs to the same step. When it runs out, the job stops and asks the owner.

### Job

A job is a template plus inputs. At start it:

1. Copies the template and resolves every step tag to a concrete revision. A running job never changes underneath you.
2. Snapshots every input to Markdown files in the job's workspace, so all steps read the same version.
3. Clones the repository into its own volume and creates a branch.

Job state is rebuilt from its event log, so a restart loses nothing.

## Engine

- A state machine per job: current step, round counts, status (`running`, `waiting`, `paused`, `done`, `failed`, `stopped`).
- Every transition is one appended event in SQLite. No state lives only in memory.
- Step executors are plugged in per type behind one interface, so tests use fake executors:

```ts
interface StepExecutor {
  run(ctx: StepContext): AsyncIterable<StepEvent>; // ends with { outcome }
}
```

- A scheduler caps how many agent steps run at once (default 3). Extra jobs queue.
- Hitting the plan's usage limit pauses jobs; it is not a failure. Resume when the limit resets.
- Finished branches are fetched and merged one at a time, because two green jobs can still conflict.

## Running agents

Use the Agent SDK's `query()` with streaming input, one session per step.

- `settingSources: []` so a repository cannot inject hooks or settings. Loosen later if wanted.
- `canUseTool` is the bridge to the inbox. It receives both permission requests and Claude's clarifying questions (`AskUserQuestion`). Resolve it when the owner answers in the UI.
- A wait can be long. Keep the session id and be ready to stop the process and `resume` later. Check the SDK docs for deferring a request.
- Messages sent while the agent works are read after its current tool calls finish. Offer `interrupt()` as a separate button.
- Subagents cannot ask the owner questions, so each step is its own top-level session.
- Auth: the owner runs `claude setup-token` once; the engine passes the result as `CLAUDE_CODE_OAUTH_TOKEN`. Never set `ANTHROPIC_API_KEY`: it takes precedence and bills separately. Do not use `--bare`, which ignores the subscription token.

## Isolation

- **One clone per job, in its own Docker volume.** Do not use git worktrees on a shared volume: a worktree needs the main repository's `.git`, and a hook written there from one worktree runs when the engine commits in the main repository. Tested with git 2.43.
- The engine pulls results with `git fetch <clone> <branch>`. Hooks planted in the clone did not run on fetch in testing. Never run other git commands inside a job's clone from the engine.
- Agents launch through the SDK's `spawnClaudeCodeProcess` option, which hands over `command`, `args`, `cwd`, `env` and an abort signal. Replace the command with `claude` inside the image and wrap it in `docker run -i`. All traffic with the agent goes over stdin and stdout, so the container needs no ports.

```
docker run -i --rm --user 1000:1000 --cap-drop ALL \
  --security-opt no-new-privileges --memory 4g --pids-limit 600 \
  --network leo-agents \
  -v job-<id>:/work -w /work \
  -v job-<id>-claude:/claude -e CLAUDE_CONFIG_DIR=/claude \
  -e CLAUDE_CODE_OAUTH_TOKEN  leo-agent  claude <args>
```

- `leo-agents` reaches only a proxy that allowlists Anthropic and package registries.
- Never mount the Docker socket, `~/.ssh` or cloud credentials into an agent.
- Script steps run in a separate container that has the clone but no Claude token.
- Run the engine directly on the host at first. Putting it in Docker means giving it the Docker socket, which is control of the machine; use rootless Docker when that time comes.
- Starting point per agent: 1 GB RAM, 5 GB disk, 1 CPU, plus whatever the project's build needs.

The sketch above was not run against a real Docker daemon. Verify it early.

## Evaluate gate

Decides whether a change may go straight to a pull request.

1. Fixed rules in engine code, stored outside the repository so agents cannot edit them: touches auth or payments paths, database migrations, dependency changes, CI workflow edits, deleted or skipped tests, diff over 400 lines. Each rule is a toggle; path rules are user-defined globs.
2. Optional second-opinion agent with a fresh session. It can raise the risk, never lower it.

`safe` opens a pull request. `sensitive` waits for the owner. Leo never merges.

CI: `gh pr checks <pr> --watch` waits without using Claude tokens (exit code 8 means still pending). On failure, `gh run view <run> --log-failed` gives the log for the build step. Retry a failed run once before sending the job back, in case of a flaky test.

## Server

- Bind to `127.0.0.1`. Require a token on every request and reject requests whose `Origin` is not the UI's own. A local dashboard that can start agents is remote code execution if any web page can call it.
- REST for commands (start job, answer, approve, send back, stop, edit step, edit template, toggle integration). One event stream for everything live.

## UI

Eight screens. Wireframes exist as a private canvas; the descriptions below are enough to build from.

| Screen          | Contents                                                                                                                                                                                                |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Overview        | One row per template: its steps in order, with job chips sitting on the step they are in. Orange marks a job waiting for the owner. Below: a table of jobs (job, source, step, status, round, updated). |
| Needs you       | One inbox. Four kinds of item: question (answer buttons plus free text), review (opens Review), permission (allow once, always allow, deny), plan (open, approve, send back).                           |
| Job             | Step strip with the current step highlighted. Tabs: activity, spec, diff, checks, inputs. Side: message box with Send and Interrupt, round count, usage, inputs.                                        |
| Review          | Why it stopped (rule hits, second opinion), what passed, changed files with flagged ones marked, diff. Actions: approve and open PR, send back with a note, stop job.                                   |
| New job         | Template choice, a form generated from the template's inputs, max rounds, notes, "approve spec first", "draft PR". Side: the template's steps.                                                          |
| Template editor | Inputs, the loop as a graph (dashed edges are send-backs), limits. Side: the selected step's outcome wiring and a link to edit the step; a palette to add steps.                                        |
| Steps           | Library list with type. Editor: name, type, model, instructions (system prompt or skill), access (integrations, MCP servers, commands), outcomes, where it is used.                                     |
| Integrations    | A card per integration: on/off switch, the inputs, tools and actions it provides, configure.                                                                                                            |

Navigation: New job, Overview, Needs you, then Templates, Steps, Integrations. A small plan-usage meter sits at the bottom.

Build the UI from shared components in the same layering: a step chip, a step strip, an inbox item, a job row. The graph on the template editor is display-only at first; editing happens in the side panel.

## Repository layout

```
packages/
  core/           types, template validation, engine, event log
  runner/         Agent SDK wrapper, Docker launcher, script runner
  integrations/
    sdk/          the Integration interface and helpers
    github/  linear/  notion/
  server/         HTTP API, event stream, inbox
  web/            React UI
docker/           agent image, proxy
templates/        built-in templates as YAML
steps/            built-in steps as YAML
```

`core` imports nothing from the other packages. Integrations import only `integrations/sdk`.

## Milestones

Each one ends with something runnable.

1. **Core with fake steps.** Types, YAML loading and validation, step tags resolving `latest`, the engine with fake executors, SQLite event log. Tests cover: happy path, each send-back, round limit reached, sensitive change, CI failure, restart mid-job, queueing over the concurrency cap.
2. **Server and read-only UI.** API, event stream, Overview and Job screens driven by fake jobs.
3. **Real steps on the host.** Agent step through the SDK with structured outcomes, script step, clone per job. No Docker yet; use a throwaway repository.
4. **Inbox.** Questions and permissions through `canUseTool`, human steps, message and interrupt, pause on usage limit and resume.
5. **Docker.** Agent image, launcher via `spawnClaudeCodeProcess`, allowlist proxy, session volumes, script container.
6. **Integrations.** The module interface, then GitHub, Linear and Notion. Input snapshots. New job screen with the generated form. Integrations screen.
7. **Editors.** Steps screen, Template editor, tags.
8. **Evaluate, PR and CI.** Rules, second opinion, Review screen, open PR, watch CI, send failures back.
9. **Plan a project.** A second template that orders a Linear project's tickets, asks for approval, and starts one job per ticket.

## Open questions

- Should "always allow" for a permission apply to the step, the template, or everything?
- Is a diff viewer inside Leo worth it, or is a file summary plus "open in editor" enough at first?
- Tests that start their own containers need a design, because agents and scripts get no Docker socket.
- Notion's hosted MCP server offers token sign-in only on Business and Enterprise plans. Until the owner's plan is known, use the CLI.

## Checked and unchecked

Checked by hand before writing this plan: the git worktree and hook behaviour, the arguments the SDK passes to `spawnClaudeCodeProcess`, and that an in-process SDK tool runs in the engine process (with a simulated agent).

Not yet run: a real agent session on the subscription token, the Docker launcher, the proxy, and the Linear and Notion calls. The Agent SDK and Claude Code change often, so read the current docs before relying on any option named here:

- https://code.claude.com/docs/en/agent-sdk/overview
- https://code.claude.com/docs/en/agent-sdk/user-input
- https://code.claude.com/docs/en/agent-sdk/streaming-vs-single-mode
- https://code.claude.com/docs/en/agent-sdk/sessions
- https://code.claude.com/docs/en/agent-sdk/custom-tools
- https://code.claude.com/docs/en/agent-sdk/secure-deployment
- https://code.claude.com/docs/en/agent-sdk/hosting
- https://code.claude.com/docs/en/authentication

## First session

Do milestone 1 only.

1. Set up the pnpm workspace with `packages/core`, strict TypeScript, Vitest.
2. Define the types for Integration, Step (with revisions and tags), Template and Job.
3. Load and validate the `implement-feature` template and its eight steps from YAML.
4. Implement the engine with the `StepExecutor` interface, the SQLite event log and the scheduler.
5. Write fake executors whose outcomes are scripted per test, and cover the cases listed under milestone 1.
6. Add a small CLI, `leo run <template> --fake <scenario>`, that prints each transition, so the loop can be watched before any UI exists.

Stop there and report what was built, what was assumed, and anything in this plan that turned out wrong.
