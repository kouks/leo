# leo-agent: what a job's agents and checks run in. `pnpm docker:build` makes it.
# No tokens, no keys and no Docker client belong in here: an agent can read all of it.
FROM node:24.21.0-trixie-slim@sha256:173f125896c3b47ddf056734c7ea789d04595a6a08769a8f78e0df642781fb66

RUN apt-get update \
  && apt-get install --yes --no-install-recommends ca-certificates git ripgrep \
  && rm -rf /var/lib/apt/lists/*

# The version that the pinned Agent SDK expects. A test compares the two.
RUN npm install --global @anthropic-ai/claude-code@2.1.358 \
  && npm cache clean --force

# The job's files, and the sessions of its agents. A new volume takes over who owns them.
RUN mkdir /work /claude && chown node:node /work /claude

ENV LANG=C.UTF-8
# uid 1000
USER node
WORKDIR /work
