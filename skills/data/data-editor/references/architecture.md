# Architecture

The editor is four layers with one-way dependencies. Everything above the core
can be replaced without touching the file format logic.

```
public/app.mjs        browser grid, keyboard, clipboard, toolbar
      |
      | fetch JSON                        src/core/*.mjs  (same files)
      v                                        ^
src/server/app.mjs  -- HTTP -->  src/server/*.mjs -- exceljs --> .xlsx/.csv
      ^                                        |
      +------------- sheet model --------------+
```

## Layers

| Layer | Files | May import | Must not |
| --- | --- | --- | --- |
| Core | `src/core/cellref`, `model`, `format`, `csv`, `merge-ops`, `config` | nothing | `exceljs`, `node:fs`, HTTP |
| Adapter | `src/server/cells`, `sheet-ops`, `workbook`, `files` | core, `exceljs`, `node:*` | browser APIs |
| Transport | `src/server/app.mjs` | adapter, `node:http` | HTML rendering |
| View | `public/app.mjs` | core, `fetch` | `exceljs`, server files |

The core is copied from `lib/data-editor` in the skills repo. That is the single
source of truth: a bug fixed there reaches every generated editor on the next
`scaffold --force`, and the two runtimes cannot disagree about addressing,
formatting or CSV.

## Data flow

1. `WorkbookHandle.open(path)` loads the book with `exceljs`.
2. `buildSheetModel(ws)` walks used rows and returns a sparse model: `{ v, t, f,
   text, style }` per non-empty cell, plus merges, column widths and row heights.
   Display text is formatted on the server, so the browser does no locale or
   number-format work.
3. The browser keeps the model, computes pixel offsets and renders only the
   visible window.
4. An edit becomes an op list, for example
   `[{ op: "setCells", cells: [{ r: 4, c: 2, v: 12.5, t: "n" }] }]`.
5. The server captures the inverse of each op as a raw snapshot, applies the op
   to the `exceljs` worksheet, and returns the rebuilt model plus book meta.
6. `save()` writes a temp file, copies the previous file to `.bak`, and renames
   the temp file over the target.

## Why this shape

- **Sparse cells.** A 10k x 100 sheet must not allocate a million objects. Keys
  are `"r:c"` and only non-empty or visibly styled cells exist.
- **One model for both sides.** Undo, copy, CSV and export all use the same cell
  shape. There is no second "view model" to drift.
- **Typed ops, not setter calls.** Ops are serializable, testable, replayable and
  invertible. Structure changes (insert/delete) are ops too, so undo covers them.
- **Snapshots for undo, not diffs.** A snapshot of the touched region keeps the
  full `exceljs` style, so undo restores fills, borders and number formats that a
  model-level diff would flatten.
- **Server-side formatting.** `exceljs` date cells need a format painter; doing it
  once on the server keeps the browser free of `numFmt` parsing.

## Extension points

| Need | Change |
| --- | --- |
| New cell op | add a case to `applyOp` and `captureInverse` in `sheet-ops.mjs`, then a test |
| New format | extend `format.mjs` and its test; the core is shared, so both sides update |
| React shell | import `/core/*` into the app and keep the HTTP contract; drop `public/app.mjs` |
| Auth or multi-user | put a reverse proxy in front; do not add sessions to this server |
| Large books | add a delta response (`changedCells` instead of the full sheet) and a patch endpoint |

## Anti-patterns

- Importing `exceljs` in the browser or in the core.
- Storing the whole sheet in a React state tree and re-rendering it per keystroke.
- Saving on every edit; the save path is for deliberate `Ctrl+S` or a toolbar
  click, because it rewrites the file and the backup.
- Deriving display strings in the browser from raw values: the server already
  resolved `numFmt`, dates and booleans.
- Editing generated `src/core` in place: the next scaffold overwrites it.
