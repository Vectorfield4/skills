# Server API

One active workbook per server process, opened from the workspace. All bodies
are JSON; all responses are JSON except `export` and the static files.

## Endpoints

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| GET | `/api/health` | - | `{ ok, title, workspace, readOnly, open }` |
| GET | `/api/config` | - | `{ workbook, config }` |
| GET | `/api/files` | - | `{ files: [{ path, name, bytes, modified }] }` |
| POST | `/api/open` | `{ path }` | `{ workbook, config, file }` |
| POST | `/api/close` | - | `{ workbook: null, config }` |
| GET | `/api/sheets/:name` | - | `{ sheet, meta }` |
| PATCH | `/api/sheets/:name` | `{ ops, label? }` | `{ changed, sheet, meta }` |
| POST | `/api/undo` | - | `{ changed, sheet, sheetName, meta }` |
| POST | `/api/redo` | - | same |
| POST | `/api/sheets` | `{ name? }` | `{ sheet: summary, meta }` |
| DELETE | `/api/sheets/:name` | - | `{ deleted, sheets, meta }` |
| POST | `/api/sheets/:name/rename` | `{ name }` | `{ sheet: summary, meta }` |
| POST | `/api/import-csv` | `{ name?, text }` | `{ sheet: summary, meta }` |
| POST | `/api/save` | `{}` or `{ path }` | `{ saved: { path, name, bytes }, meta }` |
| GET | `/api/export?format=xlsx\|csv&sheet=:name` | - | file download |

`meta` is the workbook meta: `{ id, name, path, kind, dirty, sheets, canUndo,
canRedo, undoLabel, redoLabel }`. `sheets` entries are summaries: `{ name,
rowCount, colCount, filled, merges }`.

Sheet names are URI-encoded in the path; the server decodes them, so `Рынок РФ`
travels as `%D0%A0...`.

## Operations

An op is an object with an `op` field. Apply many in one PATCH; each is inverted
and recorded once.

```json
{ "op": "setCells", "cells": [{ "r": 0, "c": 0, "v": "Text", "t": "s" }] }
```

| Op | Shape | Effect |
| --- | --- | --- |
| `setCells` | `{ cells: [{ r, c, v?, t?, f?, style?, nf? }] }` | value, formula and/or style |
| `style` | `{ range: {r0,c0,r1,c1}, style: { b, i, u, al, va, bg, fg, nf, wrap } }` | patch every cell |
| `merge` | `{ range }` | merge the range |
| `unmerge` | `{ range }` | unmerge every intersecting range |
| `insertRows` | `{ at, count }` | insert above zero-based `at` |
| `deleteRows` | `{ at, count }` | delete `count` rows from `at` |
| `insertCols` | `{ at, count }` | insert columns |
| `deleteCols` | `{ at, count }` | delete columns |
| `colWidths` | `{ widths: { "0": 18.5 } }` | set widths, `null` resets |
| `rowHeights` | `{ heights: { "0": 32 } }` | set heights, `null` resets |

Value typing inside `setCells`:

| Payload | Result |
| --- | --- |
| `{ r, c, v: null }` | clear value and style stays |
| `{ r, c, v: "text", t: "s" }` | string |
| `{ r, c, v: 12.5, t: "n" }` | number |
| `{ r, c, v: true, t: "b" }` | boolean |
| `{ r, c, v: "2026-04-03T00:00:00.000Z", t: "d" }` | date |
| `{ r, c, f: "SUM(A1:A2)" }` | formula without `=` |
| `{ r, c, v: "x", style: { b: true } }` | value plus style |
| `{ r, c, v: 1, nf: "0.00" }` | value plus number format |

The browser parses typed text with `parseInput` from the shared core and sends
the typed item, so the server never guesses what `"1,5"` means.

## Undo

- Every op captures its inverse before it applies. `setCells`, `style`, `merge`,
  `unmerge` and `restoreRegion` capture the touched region as raw snapshots
  (value plus full `exceljs` style); structure ops capture the opposite splice
  plus a full-region snapshot for deletes.
- `max_undo` (config, 5..500) bounds the stack; the oldest entry drops.
- A new op clears the redo stack.
- Undo and redo return the rebuilt sheet, so the client replaces its model.

## Errors

| Status | When |
| --- | --- |
| 400 | bad JSON, missing path, unknown op, invalid field, bad workbook name |
| 403 | `read_only: true`, or a path escapes the workspace |
| 404 | no workbook open, unknown sheet, unknown route |
| 413 | body over 16 MB |
| 500 | unexpected adapter failure; the message is logged, the client gets it |

Error body: `{ "error": "human readable message" }`.

## Security

- The server binds `127.0.0.1` from the config and has no authentication.
- `resolveInside(root, requestPath)` rejects any path that leaves the workspace.
- Static serving resolves under `public/` and `src/core/` only; traversal fails.
- No CORS headers. A cross-origin page cannot read responses, and a JSON
  `content-type` forces a preflight that this server never approves.
- `read_only: true` blocks PATCH, save, undo, redo, sheet structure and import.
- Uploads are deliberately absent: the file picker lists the workspace, so the
  editor cannot be used to write arbitrary bytes.

## Examples

```bash
curl http://127.0.0.1:4317/api/health

curl -X POST http://127.0.0.1:4317/api/open \
  -H "content-type: application/json" \
  -d '{"path":"report.xlsx"}'

curl -X PATCH "http://127.0.0.1:4317/api/sheets/Sheet1" \
  -H "content-type: application/json" \
  -d '{"ops":[{"op":"setCells","cells":[{"r":0,"c":0,"v":"Total","t":"s"}]}],"label":"edit"}'

curl -X POST http://127.0.0.1:4317/api/save \
  -H "content-type: application/json" -d '{}'
```

## Concurrency

One process, one active workbook, no locking. Two browsers pointed at the same
server share the in-memory book; two servers pointed at the same file race on
save. Run one editor per file. The `.bak` and the atomic rename bound the damage
of a mistaken overwrite.
