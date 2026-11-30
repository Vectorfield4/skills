# Experience Memory via pgvec

Use this protocol only when prior experience can change the implementation:
the task repeats a previous effort, is a re-review after a bounce, has a
substantial architectural decision, or the user asks for past project
learnings. Do not recall memory for routine isolated work. Native Pi tools may
be registered under `pgvec_`; if unavailable or failing, continue without
memory. API details live in `../../../ai/references/pgvector-api.md`.

## Architect-provided context (architect → workers)

When a recall is useful, the owning architect makes a focused request and
passes only relevant results to its workers. Valid architect roles are
`ui-architect`, `backend-architect`, and `devops-architect`.
Workers consume it; they never recall (`component.md` step 3 enforces).

```
// Depth-1 architect, before delegating:
results = pgvec_recall_memory({ query:"<main goal> <project>", limit:10 })
metadata.memory_context = summarize(results)
metadata.anti_patterns = pgvec_recall_memory({ query:"<main goal> <project>", tag:"anti-pattern", limit:3 })
```

Workers use `task.metadata.memory_context` and
`task.metadata.anti_patterns` when supplied. Missing fields mean no relevant
context was available; proceed using project files as the source of truth.

## Principles

- Memory is experiential and advisory, never authoritative. `AGENTS.md` on disk is the source of truth.
- Append-only. Updates via `pgvec_remember` (idempotency_key) or `pgvec_retract_evidence`. Never delete or rewrite.
- Retract only records your own profile submitted. The owning worker holds task evidence; reviewer owns review evidence.
- Never block the task on a memory call; on error or unavailable tools,
  continue without context.
- Store compressed structured outcomes, never raw full-source dumps.
- Write only when the outcome is a reusable lesson: non-obvious approach, pitfall, or reusable decision. Skip routine/mechanical tasks and "passed" verdicts; composing trivial evidence wastes cost. Bounce, explore, design-decision, and feedback writes always write. Rules and docs caches are plain on-disk files, not memory.

## Recall (only when the task meets the criteria above)

- `pgvec_recall_memory({ query:"<concise goal of the work>" })`
- Short goal-oriented query (e.g. `StyleX tokens + createT i18n pages for <project>`), not a long paste.
- Filter by record type via `tag`, not tokens in the query: `pgvec_recall_memory({ query:"auth form", tag:"anti-pattern" })`.
- Response items: `{ evidence_id, context, space_kind }`. Read `context` (≤ 2000 chars); never `content`. The structured prefix is the discriminator: `project:`, `valid_until:`, `type:`.
- Top results are context hints; high-confidence results still pass validation (lint / test / build) before commit.
- Anti-pattern recall: `pgvec_recall_memory({ query:"<goal> <project>", tag:"anti-pattern" })`, only for repeated, bounced, or consequential work where a known failure is relevant.
- Exploration anti-patterns: use the same focused call after an exploration escalation; do not recall this tag for routine work.
- On failure or empty results: proceed without context.

## Remember (after a successful task)

```
pgvec_remember({
  content: "project: <project>\ntype: <type>\ntags: project:<project>,<type>,<relevant-concepts>\nconfidence: medium\nvalid_until: <YYYY-MM-DD, today + 90 days>\n\n<concise summary, under 200 chars>",
  tags: ["project:<project>", "<type>", "<relevant-concepts>"],
  source_type: "observation",
  valid_until: "<YYYY-MM-DD, today + 90 days>",
  confidence: "medium",
  idempotency_key: "<type>:<project>:<task_id>"
})
```

- Required: `content`, `source_type` (enum `conversation|document|observation|manual`), `idempotency_key`. Unknown keys rejected (`additionalProperties: false`) — no `predicate`/`entity`/`polarity`.
- `tags` — query filter; recall `tag` must equal a stored tag.
- Record types: `anti-pattern`, `review-bounce`, `design-decision`, `verified`, `user-feedback`, `project:<name>`.
- `source_type`: experiential outcomes → `observation`; project metadata → `manual`.
- Structured prefix stays in `content`; flat `tags` array drives the recall `tag` filter.
- `valid_until` — TTL date (ISO `YYYY-MM-DD`); retired by QA's `memory-gc` after it passes.
- `idempotency_key` — stable key per record; dedupes re-sent writes.
- `remember` is async fire-and-forget; returns `submission_id`. Do not poll in the task flow; a failed async write is harmless.
- Call `remember` only AFTER success (validation passed / task completed), never for work in progress.
- `content`: one sentence (~200 chars) for ordinary tasks; longer for review verdicts and exploration anti-patterns.

## Corrections

- Recalled solution proved wrong: `pgvec_retract_evidence({ evidence_ids:["<evidence_id from recall>"], reason:"..." })` — take `evidence_id` from the recall result.
- Retract only your own records. Reviewer-owned records are corrected by the reviewer.
