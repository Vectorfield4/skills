---
name: taskcraft-create-issue
description: "Create a TaskCraft issue from a task request, checking the project and existing issues first. Triggers: create a TaskCraft task, add an issue, put this on the board, заведите задачу, создай задачу."
---

# Create a TaskCraft issue

Use this skill only when the user asks to create an issue. A request to draft or discuss a task is not permission to create it.

## Choose a connection

1. Prefer the TaskCraft MCP tools `list_projects`, `search_issues`, `create_issue`, and `get_issue` when they are available.
2. If MCP is unavailable, use REST at `TASKCRAFT_URL`, defaulting to `http://localhost:8788`. Use the `/api/v1` path and bearer token from `TASK_CRAFT_TOKEN`.
3. In PowerShell, create the Authorization header in memory:
   ```powershell
   if ([string]::IsNullOrWhiteSpace($env:TASK_CRAFT_TOKEN)) { throw 'TASK_CRAFT_TOKEN is unavailable to this process' }
   $base = if ($env:TASKCRAFT_URL) { $env:TASKCRAFT_URL.TrimEnd('/') } else { 'http://localhost:8788' }
   $headers = @{ Authorization = "Bearer $env:TASK_CRAFT_TOKEN" }
   ```
   Do not print the token or headers, or put the token in a URL, saved file, or literal command argument. If the variable is missing, report that the current process cannot read it. Never ask the user to paste the token into chat.
4. On 401, report an invalid or unavailable token. On 403, report a read-only token or missing permission. Do not retry a failed write blindly.

## Create the issue

1. Find the project with MCP `list_projects` or REST `GET /api/v1/projects`. Use context from the conversation only when it identifies one project. Ask if the target is ambiguous.
2. Read project setup with MCP `list_projects` for its key or REST `GET /api/v1/projects/{key}`. Use the configured issue types and their exact names.
3. Choose `Task` for an ordinary task if available. Otherwise use the first standard issue type. MCP accepts the type name. REST requires its `typeId`. Omit status so TaskCraft applies the project's default.
4. Search for duplicates in the project. Use MCP `search_issues` or REST `GET /api/v1/search` with `project={key}` and a URL-encoded TQL query for the title and distinctive terms. If a likely duplicate exists, show its key and title and ask whether to reuse it or create a separate issue.
5. Write a short, specific, action-oriented title. Put relevant context and a clear result in the Markdown description. Add acceptance criteria only when the request supplies enough information. Do not invent requirements, owners, dates, estimates, or business context.
6. Create the issue. MCP: call `create_issue` with `project_key`, `title`, and `type`. REST: call `POST /api/v1/issues` with JSON containing `projectKey`, `title`, `typeId`, and optional `descriptionMarkdown`. Add optional fields only when the user provided them or they are explicit in the conversation. REST field names include `priority`, `assigneeId`, `labels`, `parentKey`, `sprintId`, `storyPoints`, `estimateMinutes`, `dueDate`, and `startDate`. Resolve IDs from project setup or the members endpoint. Never guess IDs.
7. Verify the issue with MCP `get_issue` or REST `GET /api/v1/issues/{key}`. Confirm its key, project, and title match the request.
8. Report the issue key, title, project, and link when available.

## Safety

- Never create an issue based only on a proposed draft or discussion.
- Never guess the project when more than one project could match.
- Never expose or save an API token. Authentication belongs in MCP configuration or the process environment.
