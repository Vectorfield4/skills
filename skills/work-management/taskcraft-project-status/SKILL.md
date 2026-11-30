---
name: taskcraft-project-status
description: "Summarize a TaskCraft project, board, or sprint using read-only access. Triggers: project status, sprint status, TaskCraft overview, how is the project going."
---

# TaskCraft project status

Prepare a concise update using read-only TaskCraft access. Prefer MCP tools when available. Otherwise use REST at `TASKCRAFT_URL`, default `http://localhost:8788`, with `/api/v1` paths and bearer token from `TASK_CRAFT_TOKEN`.

In PowerShell, create the Authorization header in memory. Do not print the token or headers, or put the token in a URL or saved file.

```powershell
if ([string]::IsNullOrWhiteSpace($env:TASK_CRAFT_TOKEN)) { throw 'TASK_CRAFT_TOKEN is unavailable to this process' }
$base = if ($env:TASKCRAFT_URL) { $env:TASKCRAFT_URL.TrimEnd('/') } else { 'http://localhost:8788' }
$headers = @{ Authorization = "Bearer $env:TASK_CRAFT_TOKEN" }
```

If the token is missing, report that the current process cannot read it. Never ask the user to paste it into chat. Use GET requests only.

## Steps

1. Identify the project with MCP `list_projects` or REST `GET /api/v1/projects`. Ask if its name is ambiguous.
2. Read project setup with MCP `list_projects` for the selected key or REST `GET /api/v1/projects/{key}`. Use the boards, workflow, and open sprints returned there.
3. For a board view, call MCP `get_board` or REST `GET /api/v1/boards/{boardId}` with the board ID from project setup. Report status, assignee, priority, and blocked state when available.
4. For sprint status, call MCP `get_sprint` or REST `GET /api/v1/projects/{key}/sprints`. The list includes sprint names, IDs, state, goal, and dates. Use the active sprint by default. For a named sprint, select it from this list. For burndown, use `GET /api/v1/sprints/{id}/burndown`.
5. For project health, call MCP `run_report` or REST `GET /api/v1/projects/{key}/reports/{report}`. Supported reports are `overview`, `velocity`, `cumulative-flow`, `cycle-time`, `created-resolved`, and `workload`. Use the sprint endpoint for burndown.
6. Use MCP `search_issues` or REST `GET /api/v1/search` only when issue detail is needed. URL-encode the TQL query and keep results within the selected project.
7. Summarize on-track, blocked, overdue, and unassigned work from returned data. Link issue keys when URLs are available. State the report window or sprint. Do not infer a trend from one snapshot or present estimates as completed work.
8. If neither MCP nor REST is available, report that limitation instead of guessing.

Do not create or modify issues, comments, sprints, or project settings.

