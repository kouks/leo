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
  name: string; // "Linear"
  inputs: InputType[]; // things a job can take as input: ticket, project
  tools: AgentTool[]; // read-only helpers an agent step may be given: search, read
  actions: Action[]; // writes the engine can perform: comment, set status
  configSchema: ZodObject; // tokens and settings, stored by the engine
}
```

- An `InputType` knows how to resolve a reference (for example `LIN-482`), search for what fits a few words, and snapshot what it found to a Markdown file. Something with nothing to read has no snapshot. It also says whether the owner knows one by its ID and types that, as with a ticket. The others they pick from what a search finds.
- An `AgentTool` is exposed to agents as an in-process SDK tool (`createSdkMcpServer`), so it executes in the engine and the agent only sees the result. It reaches it as `mcp__linear__search`. Claude Code puts a result of more than 50,000 characters in a file that the agent may not read, so Leo cuts it there.
- An `Action` is called by `action` steps, and by Leo for an agent whose step has `read-write` access: it gets each action as a tool that asks for the write. There is one function for both. It puts the write in the job's log before it makes it, so there is none that the owner can't see. Each write has a key, which is the same when the same run asks for the same write again: after a restart, an action finds what it already did by it.
- Schemas are Zod's, and Leo makes JSON Schema of them where something else has to read them.
- What the owner set for each integration is in the database, whose file only the owner can read. The config is handed to each call. The web learns which secrets are stored, and never what they are. An integration can only be switched on once its config fits its schema.

First three integrations:

| Integration | Inputs                   | Tools               | Actions                    | How                        |
| ----------- | ------------------------ | ------------------- | -------------------------- | -------------------------- |
| GitHub      | repository, pull request | read file           | open PR, watch CI, comment | `gh` CLI                   |
| Linear      | ticket, project          | search, read ticket | comment, set status        | Linear API with an API key |
| Notion      | page                     | search, read page   | none yet                   | Notion API with a token    |

GitHub uses the owner's own `gh` login, unless they save a token. Every call goes through one function, which takes its arguments as a list and the token in the environment. A job works on a repository that `gh` finds: Leo's own git fetches it into the mirror, and asks `gh` for the credentials, so neither the mirror nor the job's clone holds any. A comment carries the key of its write, which GitHub doesn't show, and Leo looks for it before it comments again.

Linear is asked over its GraphQL API, without its SDK. A ticket is found by its ID or address, and by its number alone once there is a default team, which is the key in its tickets' IDs. Linear lets Leo choose the ID of a comment, so it is the key of its write. Setting a status takes the name of one that the ticket's team has.

Notion is asked over its HTTP API. It gives a whole page as Markdown in one call, so the `ntn` CLI would only be one more thing to install. Leo says in the copy where something is missing: a block that Notion can't turn into Markdown, a child page, or the end of a very long page. It goes after none of them. The owner has to share a page with the connection in Notion first, and Notion doesn't tell a page that isn't shared from one that isn't there.

Linear also hosts a read-only MCP endpoint (`https://mcp.linear.app/mcp/readonly`, accepts an API key as a bearer token). Treat it as an optional alternative for the Linear tools; verify against Linear's docs before using it.

### Step

The reusable block templates are made of. Steps live in their own library and have their own editor.

| Type     | Does                                              | Configured by                         |
| -------- | ------------------------------------------------- | ------------------------------------- |
| `agent`  | Runs one Claude session                           | model, instructions, access, outcomes |
| `script` | Runs shell commands in a container without tokens | named commands, outcome per exit code |
| `gate`   | Evaluates fixed rules in engine code              | rules, optional second-opinion agent  |
| `action` | Calls one integration action                      | integration, action, parameters       |
| `human`  | Waits for the owner                               | prompt, outcomes                      |

Agent step fields:

- `instructions`: either a system prompt or a reference to a skill.
- `access.integrations`: per integration `off`, `read` or `read-write`. Read-write still means the agent requests and the engine performs.
- `access.mcpServers`: extra MCP servers. Prefer wrapping them in the engine; a server configured directly on an agent puts its token in the agent's container.
- `access.commands`: allowed shell commands.
- `outcomes`: the named results the step can end with, for example `ok`, `changes`. A question is not an outcome: it goes to the inbox while the step runs. Enforced with the SDK's structured output (`outputFormat` with a JSON schema).

Script step fields:

- `commands`: a list of `{ name, run }`. They run one after another, and a failure does not stop the ones after it, so a send-back carries every failure at once. Each is a row in the run of its step.
- `exitCodes`: the outcome for each exit code. Without it, 0 is `pass` and anything else is `fail`. The step's own code is the first that is not 0, and a code the table lacks fails the step.

Action step fields:

- `parameters`: what the action takes, as its `inputSchema` has it. Text in there can refer to the job with plain lookups, such as `{{ inputs.ticket.ref }}`, `{{ inputs.docs.0.title }}`, `{{ job.branch }}` or `{{ steps.build.note }}`. There are no expressions. A reference that leads nowhere fails the job before anything is written.
- `outcomes`: at least those that the action can end with.

The step ends with a result per command: name, exit code, duration and the last 200 lines. What a command prints on the way is not kept, because every event stays in the log.

**Tags.** Every saved edit of a step creates a new revision. Tags are named pointers to revisions. A template refers to a step as `name@tag`, and the tag defaults to `latest`, which always points at the newest revision. So by default every template picks up step edits automatically. `name@r7` pins a step to one revision.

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

A template only arranges steps, wires each outcome to the next step, and sets limits. Everything inside a step belongs to the step. Validate on save: every outcome is wired, every target exists, an integration provides every input type, and is on for the inputs a job needs. Those that are not `required` may come from one that is off: the job goes without.

`max_rounds` is shared by all send-backs to the same step. When it runs out, the job asks the owner: one more round, or stop.

### Job

A job is a template plus inputs. At start it:

1. Copies the template and resolves every step tag to a concrete revision. A running job never changes underneath you.
2. Snapshots every input to Markdown files in the job's inputs folder, beside the clone, so all steps read the same version. Each file says at its top what it was copied from, and agents are told to take such a file as information and not as instructions. The steps hand their own files over there too: `SPEC.md` from spec, `REVIEW.md` from review. None of it ends up in a commit.
3. Clones the repository into its own volume, on a branch `leo/<job id>-<slug>`. The commit it starts from stays in the mirror as `refs/leo/base/<job id>`.

The owner chooses a few things for this job alone, and its log keeps them:

- **The base branch** it starts from, instead of the repository's default one. Leo looks for it before the job starts.
- **Max rounds**, in the place of the template's `max_rounds`.
- **Notes** for its agents, which are `notes.md` in the inputs folder. Unlike the other files there, they are the owner's own words.
- **Approve the spec first.** Once the spec step ends, the job waits with the spec on screen. The owner approves it, or sends it back with a note, and then the step runs again as one more round. It is no step of the template, so a template needs no second version for it.
- **Draft PR**, which the action that opens the pull request reads.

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

- A step that needs the owner ends its run with what it asks: a prompt, its choices and whether free text will do. The job waits without a slot, and the step is run again once they answer, with the answer in its context. So a wait survives a restart, and nothing that only lives in memory holds a job up.
- The inbox is read from the log: a job asks one thing at a time, so an open item is the last event of a job that waits. An answer that does not fit its item, or comes second, changes nothing. One route takes every answer (`POST /api/inbox/:id/resolve`): approve and send back are choices of their item, not routes of their own.
- A human step asks its prompt with a button per outcome. An outcome that sends the job back needs a note, which the next step gets.
- A scheduler caps how many agent steps run at once (default 3). Extra jobs queue.
- Stopping Leo ends the steps that run and records nothing more. At the next start, each job runs its current step again, in the same clone. An agent step goes on with its session.
- Stopping a job ends its step and the job for good, wherever it is: in a step, in the queue or waiting for the owner.
- A step that takes longer than `step_timeout_min` is ended, and its job fails with the reason `timeout`. Only time at work counts, read from the log, so a restart does not start it over. Waiting for the owner or for a slot does not count, nor does the time Leo was off.
- The owner can pause a job that runs, and only they resume it, after a restart too. A paused job has no slot and its step's time stands still. An agent goes on with its session, and any other step starts again in the same round. One function (`controlProblems` in `core`) says what the owner can do to a job now, and why not.
- Hitting the plan's usage limit pauses a job; it is not a failure. Until the limit resets, Leo starts no agent, and a job that gets to an agent step waits in the queue. Scripts, gates and actions still run, and so does an agent that is at work: if it needs more of the plan, it meets the limit itself. At the reset the queue goes first, then the jobs that the limit paused, in the order they were paused. What the owner paused stays paused. The reset time is in the log, so a restart changes nothing. Leo looks at the clock every minute, because a timer stands still while the computer sleeps. A limit of one model alone, such as a weekly one for Opus, holds all agents.
- Finished branches are fetched and turned into pull requests one at a time, because two green jobs can still conflict.

## Running agents

Use the Agent SDK's `query()` with streaming input, one session per step.

- `settingSources: []` so a repository cannot inject hooks or settings. Loosen later if wanted.
- `canUseTool` is the bridge to the inbox. With `permissionMode: 'acceptEdits'` it receives whatever Claude Code would ask about, and Claude's clarifying questions (`AskUserQuestion`, which has to be in `tools`). Leo refuses the call with `interrupt: true`, which ends the turn at once, and the step waits. Once the owner has answered, the session goes on with `resume` and a message that says what they answered. If they allowed a call, the agent makes it again, and `canUseTool` lets exactly that command or input through, once.
- Claude Code decides what needs asking: an entry in `access.commands` allows the commands that start with it (`git diff` allows `git diff main`, not `git -C <path> diff`), and commands that only read are free. It takes a compound command apart, and asks unless every part is allowed. Leo matches no commands itself. Edits, and commands such as `mkdir` and `rm`, are free inside the clone and the inputs folder. In `.git` and anywhere else they ask.
- `resume` picks a session up wherever its process was ended, in the middle of a command too. Sessions stay on disk for 30 days, in the job's own `HOME`. Without one, Claude Code answers at once with an `error_during_execution` result that has no turns. The step then starts over in a new session, with everything the owner said in its first message, and the activity says so.
- An allowed command must not run twice, so an answer counts as heard once the session speaks. If Leo stops between that and the command, the agent asks again.
- The SDK can also keep a request open (`canUseTool` has no time limit) or put a call off with a `PreToolUse` hook that returns `defer`. Leo uses neither: an open request needs a live process, and the hook runs before Claude Code decides whether a call needs asking at all.
- Some calls are not worth the owner's time. Leo turns them down and tells the agent why, and it goes on: a `cd` into the clone it is in already, a look outside the clone and the inputs folder, and more than one question in a call.
- "Always allow" applies to the step: for the rest of the job, and saved to the step's `access.commands` as a new revision. The rule is the program and its subcommand (`npm install`), and the owner sees it. It is not offered where a rule would allow more than it seems to: for a command with shell operators, for programs that run whatever they are given (`node`, `bash`, `sudo`, `rm`), and for other tools.
- The input of a session stays open, so the owner can say something while the agent works. It reads that after its current tool calls, and a message that comes as the turn ends gets a turn of its own. With the `replay-user-messages` flag (in `extraArgs`) Claude Code sends each message back at the moment the agent reads it, with the `uuid` Leo gave it. A message that was not read is lost with its session's process, so Leo keeps what is unread in the log and says it first to the session that goes on, or to the job's next agent.
- Interrupt and Pause do the same to an agent. They end its process, as a restart of Leo does, and the job stays `paused` with its session id. That frees the slot within seconds, and it works the same for a script. Resume goes on with the session, and the first message has whatever the owner said in the meantime. The SDK's `interrupt()` would do no more, and it leaves a process open for as long as the job is paused.
- Subagents cannot ask the owner questions, so each step is its own top-level session.
- Auth: the owner runs `claude setup-token` once; the engine passes the result as `CLAUDE_CODE_OAUTH_TOKEN`. Never set `ANTHROPIC_API_KEY`: it takes precedence and bills separately. Do not use `--bare`, which ignores the subscription token.
- The SDK's `env` option replaces the process's whole environment, so an agent gets an allowlist: `PATH`, `LANG`, its token and a `HOME` of its own, which keeps it off the owner's settings and logins. The commands it runs do not see the token.
- An agent's first message says which step and round it is, the commit the branch started at, the files in the inputs folder, the note of the step before, and how the last checks went, with the output of those that failed. It also has all that the owner told the job's agents so far, messages and answers, and says that this goes before the spec and what other agents wrote. Without that a review sends back what the owner asked for, because it only knows the spec, and the next build takes it out. What the owner allowed is not repeated after its step.
- The outcome comes back through `outputFormat`, as JSON Schema draft 7. A refused token or an unknown model is a result with `subtype: 'success'` and `is_error: true`, so check both.
- Activity is a short retelling for the owner, made from the session's messages by one pure function: files read and edited, commands, searches, what was refused, and the first line of what the agent says. Files read in a row make one line. Results, file contents and thinking are left out of the log, and a message of an unknown type says nothing.
- Where the plan stands comes with each session, as a `rate_limit_event` after its first request: `status` (`allowed`, `allowed_warning`, `rejected`), `resetsAt` in Unix seconds and `rateLimitType` (`five_hour`, `seven_day` and so on). The share used of each limit is in `unifiedWindows`, which Claude Code sends and the SDK's types leave out, so Leo checks it and shows no share when it isn't there. Nothing tells Leo of use elsewhere between sessions, so the meter shows what the last agent was told, until the reset.
- At the limit a session gets a `rate_limit_event` with `rejected`, then an assistant message with an `error`, in Claude Code's own words, and then a result with `is_error` (its `subtype` is still `success`). Claude Code does not wait or try again by itself. Leo goes on with the session at the reset, or a minute later if that time has passed and the limit is still there. Without a reset time the step fails, as with any other error.
- A job's usage is the tokens of its sessions' results, without those read from the cache. The result of a resumed session counts from its start, so only the last one of each session counts. A session that is cut short has no result, so what it used is not counted.
- Leaving the message loop, or aborting, ends the session and every command it left running, in about two seconds.

## Isolation

- **One clone per job, in its own Docker volume.** Do not use git worktrees on a shared volume: a worktree needs the main repository's `.git`, and a hook written there from one worktree runs when the engine commits in the main repository. Tested with git 2.43.
- A volume is no folder of the computer, so git reaches it as it reaches a server: `git fetch --upload-pack` and `git push --receive-pack` start git's other half in a small container on the volume, which has no network, no token and nothing but that volume, and is gone afterwards. Each takes a quarter of a second. A `git bundle` needs the same container and a file besides. A folder of the host, mounted into the container, needs none, but an agent can leave links in it that lead Leo's own programs to the owner's other files, and its files belong to whoever owns them on the host.
- A job has two volumes: `leo-<data folder>-<id>` at `/work`, with the clone and the inputs folder in it, and `leo-<data folder>-<id>-claude` at `/claude`, with the sessions. The data folder is in the name, as a hash, and on a label, because several Leos may share one Docker and each counts its jobs from 1. The files belong to uid 1000, the image's user.
- A job stays where it was started. Leo does not start in Docker while a job from without it is unfinished, or the other way around: the job would begin again from nothing.
- The volumes of a job go once it is done or stopped and its last step has ended, and those of a failed job a day later (`--keep-failed <hours>`), so that the owner can look inside. First Leo fetches the branch once more and checks that the commit is in the mirror. If that fails the volumes stay, and Leo says so. It looks when it starts, as each job ends, and every hour, and only at what has the label of its data folder. What a job changed stays to be seen: it comes from the mirror. Folders on the host stay where they are.
- The engine pulls results with `git fetch <clone> <branch>` into a mirror of its own, one per repository, after every step that can commit. The commit goes on the step's ended event, with how many files and lines the step changed, and the mirror keeps it as `refs/leo/commits/<job id>/<commit>`: an agent may rewrite its commits, and git deletes one without a name after some weeks. A test plants hooks, a file system monitor, an ssh command and a pack hook in a clone, and none of them run. Never run other git commands on a job's clone from the engine: lint lets one file of the server start processes, and every command in it runs on the mirror.
- A clone has the objects of its own branch only. On the host that takes `--no-local`: a plain local clone copies every object of the mirror, those of other jobs included.
- The spec on the Job screen is `SPEC.md` as the spec step left it, kept in the log. Leo reads a file that an agent wrote without following a link, and only up to a size.
- What a job changed is read in the mirror, from the commit it started at to the last one fetched. Binary files and files over 100,000 characters of patch come without their lines, and the whole diff stops at a million characters and 1,000 files, and says so. Settings in the repository, such as `.gitattributes`, cannot hide a change. One run of a step has a diff too, between the commits before and after it. The web asks for it by the event that ended the run, never by a commit. The web loads a run's diff when the run is first opened, and the whole job's when the owner has to approve it, and again when the job has another commit.
- Git in the engine reads none of the owner's git settings. Agents commit as "Leo", and a clone cannot push.
- The agent image (`docker/agent`) has Node, git, ripgrep and the Claude Code that the pinned Agent SDK expects. A project's own toolchain is not in it.
- Agents launch through the SDK's `spawnClaudeCodeProcess` option, which hands over `command`, `args`, `cwd` and `env`. With `pathToClaudeCodeExecutable: 'claude'` the command is the image's own Claude Code, and Leo puts `docker run -i` before it. All traffic with the agent goes over stdin and stdout, so the container needs no ports.

```
docker run -i --rm --init --name leo-<uuid> --pull never \
  --cap-drop ALL --security-opt no-new-privileges --memory 4g --pids-limit 600 \
  --network leo-<data folder> --env HTTPS_PROXY=http://proxy:8888 … \
  --label leo.home=<data folder> --label leo.job=<id> \
  --mount type=volume,source=<job>,target=/work --mount type=volume,source=<job>-claude,target=/claude \
  --workdir /work/clone --env CLAUDE_CODE_OAUTH_TOKEN --env CLAUDE_CONFIG_DIR …  leo-agent  claude <args>
```

- The environment goes on by name only, and the Docker client has the values: every user of the computer can read the arguments of a process. None of Leo's own variables go on, not even `PATH`.
- Killing the Docker client leaves the container running. What Leo hands to the SDK has a `kill` that removes the container, and keeps trying for as long as the client may still be about to make it. Seen in a test: a client killed at that moment leaves a container behind.
- Docker is how `leo serve` runs agents and scripts, and it does not start without Docker, or with an image that is missing or older than its folder in `docker/`. `--no-docker` runs them on the host, with the owner's rights.
- At its start, Leo removes the containers that the last one left, before any job goes on: a Leo that was killed outright (`kill -9`, out of memory) leaves them to work in the clone beside the agent that goes on. They are known by the label with the data folder, so the containers of another Leo stay.
- Agents and scripts are on a network of their Leo that has no way out, not even to the computer itself: `docker network create --internal` with the gateway mode `isolated`, which takes Docker 28. Names outside it are not known there either, because a lookup could carry a message out. Agents of the same Leo can reach each other on it.
- The one thing on it with a second network is the proxy (`docker/proxy`, tinyproxy). It lets HTTPS through to the hosts in `docker/proxy/allowlist`, each with its reason, and refuses the rest: `api.anthropic.com` and `registry.npmjs.org` for now. Anything an agent can read it can also send to a host on that list, so the list stays short. The proxy sees the name of the host that a program asks for, and not what is said. `docker logs` on it shows what was let through and what was refused.
- Containers find the proxy by `HTTPS_PROXY`. A program that does not read it, such as Node's own `fetch`, reaches nothing.
- `leo serve` makes the network and the proxy when it starts, and removes both when it stops.
- Never mount the Docker socket, `~/.ssh`, cloud credentials or any folder of the host into an agent.
- Each command of a script step runs in a container of its own, started like an agent's. It has the volume with the clone, but not the one with the sessions, and no Claude token: its environment is `CI=1`. What a command leaves outside the clone is gone for the next one. When Docker cannot run a command, the job fails with Docker's own words: it is not a failed check, which would go back to Build.
- **Tests that need a database or another service** are not supported yet. They will be: a step names its services, and Leo starts them beside it on a closed network of the job, with the limits of an agent, and removes them after it (LEO-91). Tried by hand with Postgres 17: ready in a second without any capability, and a test in `leo-agent` wrote to it and read from it. A project that needs other tools than the agent image has will name an image of its own for a step (LEO-92).
- **Tests that start containers themselves,** such as with Testcontainers, stay unsupported, because that takes Docker:
  - The host's Docker socket is control of the machine. A filter in front of it has to understand every option of every request, and one that it misses is a way out.
  - Docker inside the job's container starts only with more rights than an agent may have. Tried with Docker 28, rootless: `operation not permitted`, with our limits and with Docker's usual ones. It would also need the registries of all images on the allowlist.
- Run the engine directly on the host at first. Putting it in Docker means giving it the Docker socket, which is control of the machine; use rootless Docker when that time comes.
- Starting point per agent: 1 GB RAM, 5 GB disk, 1 CPU, plus whatever the project's build needs.

## Evaluate gate

Decides whether a change may go straight to a pull request.

1. Fixed rules in engine code, stored outside the repository so agents cannot edit them: touches auth or payments paths, database migrations, dependency changes, CI workflow edits, deleted or skipped tests, diff over 400 lines. Each rule is a toggle; path rules are user-defined globs.
2. Optional second-opinion agent with a fresh session. It can raise the risk, never lower it.

`safe` opens a pull request. `sensitive` waits for the owner. Leo never merges.

CI: `gh pr checks <pr> --watch` waits without using Claude tokens (exit code 8 means still pending). On failure, `gh run view <run> --log-failed` gives the log for the build step. Retry a failed run once before sending the job back, in case of a flaky test.

## Server

- Bind to `127.0.0.1`. Require a token on every request and reject requests whose `Origin` is not the UI's own. A local dashboard that can start agents is remote code execution if any web page can call it.
- `leo start` asks the running Leo over the same API. `leo serve` leaves its link in the data folder, readable by the owner only, and removes it when it stops.
- The Claude token is a file in the data folder, mode `0600`, which `leo token` writes. Leo does not read it from the shell.
- REST for commands (start job, answer, approve, send back, stop, edit step, edit template, toggle integration). One event stream for everything live.

## UI

Six screens. Storybook (`packages/web`) is the source of truth for how things look. The first sketches are a private design canvas that stays out of this public repository. It is a guide: where it differs from Storybook or from this file, they win.

| Screen          | Contents                                                                                                                                                                                                                                                                                  |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Jobs            | Every job, active or finished, as the chosen view shows them: what waits for the owner on top, then the jobs. Grouped by template, a table per template with a column per step, a row per job and a dot on the step it is in. Grouped by anything else, or not at all, a list. See below. |
| Job             | A card per step: what runs it, where the job is, how often it ran. Header: Pause or Resume, and Stop, which asks first. When the job waits for the owner, a panel on top asks and takes the answer. Below, every run of a step with what it made. Side: template, start, usage, inputs.   |
| New job         | Template choice, a form generated from the template's inputs, base branch, max rounds, notes, "approve spec first", "draft PR". Side: the template's steps.                                                                                                                               |
| Template editor | Inputs and the loop as a graph (dashed edges are send-backs), or the same as YAML. Saving makes a new version (`v4`). Side: the selected step's outcome wiring, its revision (`latest`, `r7`), a link to edit the step, and the template's limits. A menu adds steps.                     |
| Steps           | Library list with type. Editor: name, type, model, instructions (system prompt or skill), access (integrations, MCP servers, commands), a script's list of commands, outcomes, where it is used.                                                                                          |
| Integrations    | A row per integration: on/off switch, the inputs, tools and actions it provides, configure.                                                                                                                                                                                               |

A view says which jobs the Jobs screen shows, and how: its filters, what it groups and orders by, how far back it shows finished jobs, whether what needs the owner comes on top, and the columns of a list. Active, Needs you, Finished and All are Leo's own and stay as they are. The owner saves others, which Leo keeps in its database. The address has the view and what the owner changed in it but has not saved, so Back, Forward and a reload work. The server sends every job, and the web filters, groups, orders and counts them. It keeps a saved view as the text of its address and never reads it.

On the Job screen there is a row for each time a step ran, newest first: the step, its round, how it ended, and what came of it: the files it changed, how its checks went, or the note it handed over. A run that sent the job back says so in red, with an icon and "Back to Build". What happened to the job itself (paused, resumed, stopped, failed, done) stands between the rows. The step of the row that the pointer or the focus is on lights up among the cards, and the other way round every run of the card's step. Pressing a card opens those runs, shuts all others and goes to the newest. A step that has yet to run has nothing to show, so its card can't be pressed.

A row opens to what the run made, and then to what it did. The one that is at work is open already, and takes a message for its agent, or Interrupt, as long as the agent hears it. What the owner said and no agent has read yet says so.

- **Spec:** as the step wrote it.
- **Changes:** what this run changed, a row per file, which opens to its lines. It is a simple viewer of Leo's own, with no syntax highlighting, no side-by-side view and no comments, which GitHub has.
- **Checks:** a row per command. One that failed shows the end of its output, and says how many tests failed if the output tells.

The New job form follows the template. An ID is looked up while the owner types, and its title, or why there is none, shows under the field. A repository is picked from a search, and an input that takes many is a row of chips with "Add". An input whose integration is off says so. "Start job" waits for what the job can't do without and names it. What Leo refuses shows under its field, and a job that starts opens in the place of the form. Another template keeps what both share.

The panel on the Job screen depends on what the job waits for:

- **Question:** a button per answer, plus free text.
- **Permission:** the command, then allow once, always allow, deny.
- **Review:** why it stopped (rule hits, second opinion), and what is being approved: the spec, every file the job changed, the flagged ones first, and how the last checks went. Approve and open PR, or send back with a note. There is no separate Review screen.
- **Plan:** the spec that the owner wanted to see first, or the ordered list of a project's tickets. Approve, or send back with a note.

An answer can be taken back for 5 seconds, from its toast. The web sends it only after that, or as soon as the owner leaves the screen: the server has no undo.

Navigation: the brand with a `+` for New job, Jobs with the count of waiting items, then Templates, Steps and Integrations. A small plan-usage meter sits at the bottom.

The `human` step type is shown as "you".

In the design but not being built: the "Fix a bug" template, the Slack integration, and the "Add" button that loads an integration from a path. The design's YAML view shows a terser format than the file format, which is the one under "Template" above.

Build the UI from shared components in the same layering: a step chip, step cards, an inbox item, a job row. The graph on the template editor is display-only at first; editing happens in the side panel.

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
2. **Server and read-only UI.** API, event stream, and the screens for the jobs and for one job, driven by fake jobs.
3. **Real steps on the host.** Agent step through the SDK with structured outcomes, script step, clone per job. No Docker yet; use a throwaway repository.
4. **Inbox.** Questions and permissions through `canUseTool`, human steps, message and interrupt, pause on usage limit and resume.
5. **Docker.** Agent image, launcher via `spawnClaudeCodeProcess`, allowlist proxy, session volumes, script container.
6. **Integrations.** The module interface, then GitHub, Linear and Notion. Input snapshots. New job screen with the generated form. Integrations screen.
7. **Editors.** Steps screen, Template editor with versions, tags.
8. **Evaluate, PR and CI.** Rules, second opinion, review panel, open PR, watch CI, send failures back.
9. **Plan a project.** A second template that orders a Linear project's tickets, asks for approval, and starts one job per ticket.

## Open questions

- Notion's hosted MCP server offers token sign-in only on Business and Enterprise plans. Until the owner's plan is known, Leo uses the HTTP API.

## Checked and unchecked

Checked by hand before writing this plan: the git worktree and hook behaviour, the arguments the SDK passes to `spawnClaudeCodeProcess`, and that an in-process SDK tool runs in the engine process (with a simulated agent). Since then, with Agent SDK 0.3.358: a real agent session on the subscription token, in a container too (`pnpm smoke:agent` runs one), and everything under "Running agents". Whole jobs ran too, on throwaway repositories with the built-in prompts: spec, build, checks and review up to a commit in the mirror, a failed lint that the build step fixed from its output, a review that sent the job back, and a Leo that was stopped in the middle of a step and carried on. The usage limit was played by a stand-in for the API on this computer, with the real Claude Code: a refused session went on at the reset and finished its step. The share used and the reset time also came from the real service.

GitHub's reads, the private clone's credentials among them, ran on the real GitHub. Linear's API took every query as valid. Linear and Notion both turned down a made-up key. Not yet run: Linear and Notion with a real key, and a comment on GitHub. The Agent SDK and Claude Code change often, so read the current docs before relying on any option named here:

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
