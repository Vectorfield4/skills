# Agent communication options

Research checked on 2026-11-28.

## Recommendation for this setup

Keep the filesystem bridge for the current local OpenCode-container to Windows-host workflow. It already crosses the environment boundary and lets the host runner expose fixed Docker actions without giving the container a Docker socket. Standardize its request/result contract and action registry before adding another runtime.

Consider A2A when agents need discovery and communication across machines or independently operated runtimes. The A2A 1.0 specification defines agent cards, messages, tasks, artifacts, and streaming. The official A2A CLI supports agent discovery and task operations, and documents `a2a-serve` for OpenCode. This would be a separate network-facing deployment with its own authentication and authorization design, not a drop-in replacement for the local bridge.

Use MCP for agent-to-tool and agent-to-data connections. MCP's client/server architecture is useful alongside A2A or a filesystem bridge, but it is not a peer-agent protocol.

## Meeting-room candidates

No project named Agents Meeting Room or equivalent was found in the scoped local project/session directories during this review. The local `_bridge` is a task queue and executor, not a meeting-room UI. Keep meeting discussion, decisions, owners, and transcripts in a separate coordination layer if those features become necessary.

Agent Room is the closest ready-made match for a persistent human and agent room. It is open source, self-hostable on Matrix, and offers a web/desktop room with CLI and MCP entry points. Its current release is marked alpha. Its self-hosting guide expects a dedicated Linux host with public DNS and ports 80/443, so setup is heavier than the local bridge. Its public lobbies and project rooms can expose messages, so use a private self-hosted room for non-public work. OpenCode support is not named in its current README and needs a small compatibility check before adoption.

Foxul (formerly `ttat288/agent-meeting`) is a smaller chair-led meeting-room project with MCP and HTTP/curl entry points. It may suit deliberation with a human making the final call. It is separate from the local executor and would need a trial with the actual agents.

Agent Office advertises support for Codex, OpenCode, live terminals, issues, pull requests, and collaborative meetings. It is a broader team workspace than a chat room. Its repository labels the project work in progress and warns of breaking changes. Evaluate it only if the live terminals, worktrees, and project boards are useful.

ACP (Agent Communication Protocol) has been merged into A2A, so new protocol work should evaluate A2A rather than build on ACP independently.

## Sources

- [A2A 1.0 specification](https://a2a-protocol.org/v1.0.1/specification/)
- [A2A and MCP comparison](https://a2a-protocol.org/v1.0.1/topics/a2a-and-mcp/)
- [Official A2A CLI](https://github.com/a2aproject/a2a-cli)
- [Foxul repository](https://github.com/ttat288/foxul)
- [Agent Room repository](https://github.com/rainyflash/agent-room)
- [Agent Office repository](https://github.com/AgentSystemLabs/agent-office)
- [IBM overview of ACP and A2A](https://www.ibm.com/think/topics/agent-communication-protocol)
