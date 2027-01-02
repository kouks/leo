# leo-agent-fake: the image that agents run in, with a stand-in for Claude Code.
FROM leo-agent
COPY --chmod=755 fakeClaude.ts fakeClaudeIo.ts /opt/fake/
USER root
RUN mkdir /opt/fake/bin && ln -s ../fakeClaude.ts /opt/fake/bin/claude
USER node
ENV PATH=/opt/fake/bin:$PATH
