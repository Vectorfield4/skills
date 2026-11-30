---
name: mcp-usage
description: "Use connected MCP servers and tools to complete tasks in external services. Triggers: MCP, use the connected app, call an MCP tool, MCP authorization, the app's tools are missing."
---

# MCP usage

Use this skill when a task can be completed through a connected MCP server or the user asks how to use MCP. MCP tools let you read from and act on external services. Pick the connected tool that matches the requested service and operation.

## Find the right tool

1. Search the available tool catalog by service name and the operation the user needs. In this environment, inspect `ALL_TOOLS` for matching names and descriptions.
2. Read the selected tool's full description and input schema before calling it. Treat that schema as the contract. Do not guess parameter names, permission scopes, endpoint paths, or payload shapes.
3. Prefer the connected service tool when it supports the requested operation. If its schema or runtime prevents the operation, use a documented API or integration fallback after verifying the endpoint, payload, and target resource. Do not substitute documentation reading or web search for an available tool call.
4. If no matching tool is available, check whether a suitable plugin or connection can be enabled. Explain what is missing only after checking the available integrations.

## Call tools

1. Use read tools first when they reveal account IDs, resource IDs, current settings, or existing records needed by a write.
2. Use only the fields and values permitted by the tool schema. Pass the user's requested values without inventing missing business data.
3. Carry out reads, reversible changes, and changes the user explicitly requested. Ask for clarification only when a required value is missing or when the requested operation is destructive, irreversible, or ambiguous.
4. After a write, use a read tool to verify the resulting state. A successful tool response is not enough if the requested resource can be checked directly.
5. If a call fails, inspect the complete structured error and correct the specific cause. Do not repeat a write blindly. Check whether the first attempt changed the external service before retrying.
6. Report what changed and cite concrete evidence from the tool result, such as resource names or IDs. Distinguish a completed change from a configured tool that still needs a restart or user action.

## Authorize a connection

1. Use the service's connected login or authorization tool when it is available. Follow its documented flow.
2. If the user must approve access in a browser, provide the actual authorization link produced for the right application and permissions. Do not send a generic documentation page in place of the link.
3. If the flow uses a copy-and-paste callback, ask only for the one-time code and submit it through the intended tool. Never ask the user to paste a client secret, password, refresh token, or access token into chat.
4. If authorization fails, read the exact provider error and compare the requested scopes with the app's registered permissions. Do not guess alternative scope strings or claim access is ready until a protected read succeeds.
5. Keep credentials out of tool output, logs, generated reports, and final answers.

## Configure MCP

1. Check the current connection and configuration before editing them. Preserve unrelated servers and settings.
2. Use the integration's documented configuration path and command. Do not invent package names, command flags, or config formats.
3. If configuration is outside the writable workspace, request the required permission through the environment's approval mechanism. Do not work around filesystem or network restrictions.
4. After configuration, verify that the server starts and exposes the expected tool. Tell the user when they must restart the host application before its tool list refreshes.

## What to tell the user

Be direct. Say which MCP tool you used, what it did, and how you verified the result. If a tool was unavailable, authorization failed, or the server needs a restart, state that exact condition and the next required action. Do not say MCP works based only on finding a config entry.
