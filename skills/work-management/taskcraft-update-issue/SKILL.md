---
name: taskcraft-update-issue
description: "Find and update existing TaskCraft issues, add comments, or log time. Triggers: update a task, change issue status, assign an issue, comment on a task, log work in TaskCraft."
---

# Update a TaskCraft issue

Make only changes the user requested. Prefer MCP tools when available. Otherwise use REST at `TASKCRAFT_URL`, default `http://localhost:8788`, with `/api/v1` paths and bearer token from `TASK_CRAFT_TOKEN`.

In PowerShell, create the Authorization header in memory. Do not print the token or headers, or put the token in a URL or saved file.

```powershell
if ([string]::IsNullOrWhiteSpace($env:TASK_CRAFT_TOKEN)) { throw 'TASK_CRAFT_TOKEN is unavailable to this process' }
$base = if ($env:TASKCRAFT_URL) { $env:TASKCRAFT_URL.TrimEnd('/') } else { 'http://localhost:8788' }
$headers = @{ Authorization = "Bearer $env:TASK_CRAFT_TOKEN" }
```

If the token is missing, report that the current process cannot read it. Never ask the user to paste it into chat. A 401 means the token is unavailable or invalid. A 403 means the token is read-only or lacks permission. Do not retry a failed write blindly.

## Find the issue

1. For an issue key such as `WEB-12`, read it with MCP `get_issue` or REST `GET /api/v1/issues/{key}`.
2. For a title or description, search with MCP `search_issues` or REST `GET /api/v1/search`. URL-encode TQL and add a project filter when known.
3. If several issues match, ask which one to change. Do not choose by recency or similarity alone.
4. Read the issue before editing. Preserve fields the user did not ask to change.
5. If both connection methods are unavailable, report that TaskCraft cannot be reached. Do not claim the change succeeded.

## Update fields

1. Use only supported fields: title, description, status, type, priority, assignee, labels, parent, sprint, story points, estimate, remaining estimate, due date, and start date.
2. For status or type changes, read project setup with MCP `list_projects` or REST `GET /api/v1/projects/{projectKey}`. MCP accepts names. REST needs `statusId` and `typeId` from that response.
3. Send only requested changes. MCP supports `add_labels` and `remove_labels`. REST `labels` replaces the complete list, so preserve existing labels unless the user asks to remove them.
4. A description update replaces the whole description. Read and preserve the rest if only part should change. REST `description` accepts plain text; use Markdown only with a field the API schema explicitly supports.
5. REST field names include `assigneeId`, `parentKey`, `sprintId`, `storyPoints`, `estimateMinutes`, `remainingMinutes`, `dueDate`, and `startDate`. Resolve IDs from TaskCraft. Use `null` only when the user asks to clear a field.
6. Call MCP `update_issue` or REST `PATCH /api/v1/issues/{key}` with the requested fields only.
7. Read the issue again and confirm the result. Report its key and changed fields.

## Comments and work logs

- Add a comment only when the user asks or supplies the text. Use MCP `add_comment` or REST `POST /api/v1/issues/{key}/comments` with JSON `{"markdown":"..."}`. Preserve the user's wording, then read comments to verify.
- Log work only when the user asks and provides a duration or clearly states one in context. Use MCP `log_work` or REST `POST /api/v1/issues/{key}/worklogs` with `time` and only requested `note`, `date`, or `remaining` fields. Never infer time spent. Read the work log again to verify.
- If a key is invalid, search by the supplied title or ask for the correct key.
- If TaskCraft rejects a status transition, read the configured workflow and report valid next steps.
