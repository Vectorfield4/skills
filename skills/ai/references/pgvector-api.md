# pgvector API reference

Syntax reference for `pi-pgvector-api-embeddings`. This file documents the
tools; it is not a callable task skill. The task-specific recall and write
policy belongs in the caller's workflow.

## Recall

```js
pgvec_recall_memory({ query: "<query>", limit: 10, tag: "<tag>" })
```

- `query` is required and should describe the goal and project, not filter tokens.
- `tag` optionally selects a record type such as `anti-pattern`, `review-bounce`,
  `design-decision`, `verified`, `user-feedback`, or `project:<name>`.
- `limit` defaults to 10 and has a maximum of 50.
- Results contain `{ evidence_id, context, space_kind }`. Read `context`, not
  `content`.

## Remember

```js
pgvec_remember({
  content: "<structured evidence, concise>",
  tags: ["project:<name>", "<record-type>"],
  source_type: "observation",
  valid_until: "<YYYY-MM-DD>",
  confidence: "medium",
  idempotency_key: "<stable-key>"
})
```

- Required fields are `content`, `source_type`, and `idempotency_key`.
- `source_type` is one of `conversation`, `document`, `observation`, or `manual`.
- Use stable tags and an idempotency key so retries do not duplicate evidence.
- `valid_until` is an ISO date. `memory-gc` retires expired records.
- Writes are asynchronous; do not poll. A failed write must not block the task.

## Other tools

- `pgvec_retract_evidence({ evidence_ids: ["<evidence_id>"], reason: "<reason>" })`
  retires evidence owned by the caller. Use IDs returned by recall.
- `pgvec_gc({})` retires expired records; call through the `memory-gc` workflow.

If the tools are not connected, continue without RAG. Project instruction files
such as `AGENTS.md` remain authoritative.
