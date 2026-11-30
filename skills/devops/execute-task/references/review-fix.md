# Review Fix (`type == "review"`)

Loaded by `execute-task` for a bounce fix; the same branch is reused.

## Steps

1. **Load project rules** — run load procedure from `references/memory.md`.

2. **Read QA findings**
   - Extract issues from the task description / latest comment.
   - When pgvec is connected, recall the persisted bounce record: `pgvec_recall_memory({ query:"<feature> <project>", tag:"review-bounce" })` and match by `task_id`. If unavailable, use the findings supplied in the task.
   - If none from either → return "No QA findings in task".

3. **Retract proven-wrong evidence** (best-effort)
   - If the failing code came from recalled memory and the record is wrong, retract it when pgvec is connected using its returned `evidence_id`.

4. **Apply fixes**
   - Work in `task.cwd` — the same single worktree.
   - Fix each reported issue per project `AGENTS.md` and relevant stack references.
   - Never write exploration anti-patterns here. If `review_iterations >= 3`,
     apply the best fix you can; the review loop escalates on its own.

5. **Validate** — run project validation (lint/test/build). Fix failures before committing.

6. **Commit** — `git add <changed files> && git commit -m "fix: <summary>" -- <same files>`

7. **Hand back**
   - Return: "Fixed: <summary>".
   - Do NOT mark as complete — the task stays in the review loop until it passes.
   - On failure: return error details.
