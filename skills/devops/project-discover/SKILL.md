---
name: project-discover
description: "Scans the workspace for projects and reads their context files."
---

# Project Discover

Scans `/workspace` for Git repos and reads their context files. Project files remain authoritative; RAG stores only concise, durable facts that are useful across tasks and are not already maintained in those files.

## Instructions

1. Run `ls /workspace` and get directories.
2. For each directory, check for `.git` (skip worktrees where `.git` is a file).
3. Read context files in priority: `AGENTS.md` → `CLAUDE.md` → `.cursorrules`
4. Extract: tech stack, dev rules, env vars, validation commands.
5. Save only a stable, non-obvious project fact when it is likely to help future work and is missing from the project context files. Use a focused `pgvec_remember` call with `source_type: "manual"`, an idempotency key, and an appropriate expiry. Do not copy the full stack, rules, environment variables, or validation commands into RAG.
6. Refresh only on user request or when the project context changes materially. If pgvec is unavailable, report the discovery without a memory write.

For tool argument details, read `../../ai/references/pgvector-api.md`.

## Tools
- `read`, `bash`, `grep`, `find`
- `pgvec_remember` and `pgvec_recall_memory` (native Pi tools)
