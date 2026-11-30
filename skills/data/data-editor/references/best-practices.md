# Best practices

Twelve rules. Each one exists because breaking it produced a concrete failure in
a real project.

## 1. Keep the core pure and shared

`cellref`, `model`, `format`, `csv`, `merge-ops` and `config` import nothing from
Node or the browser. The server and the client load the same files, so addressing
and formatting cannot disagree. Do not add `fs`, `exceljs` or `document` to core.

## 2. One model, one truth

The sheet JSON is the only state the browser holds. Do not build a second view
model, and do not cache display strings: `text` already is the display string.

## 3. Mutate through typed ops

Every change is an op, including structure changes. Ops are serializable, logged
with a label, invertible and testable without a browser. A direct `ws.getCell()`
write in an HTTP handler is a bug: it has no undo and no test.

## 4. Undo restores formatting, not an approximation

Capture raw snapshots (`value` in encoded form plus the full `exceljs` style)
before applying. A model-level diff loses borders, protection and number formats.
Verify undo on a styled cell, not only on a number.

## 5. Save atomically, keep a backup

Write to a temp file in the target directory, copy the current file to
`<name>.bak`, then rename. Never truncate the target first. A crash must leave
either the old file or the new one, never half of each.

## 6. Refuse to write when told to

`read_only: true` must block every mutating path, not just the save button:
PATCH, undo, redo, sheet add/delete/rename, import, save. The UI disables too,
but the server is the gate.

## 7. Contain every path

A request path is resolved inside the workspace and checked with
`path.relative`; anything starting with `..` or absolute is a `403`. Static
files are resolved under `public/` and `src/core/` with the same rule. This is
the difference between a local editor and a file-read primitive.

## 8. Loopback only, no auth

The editor has no login, session or token. Bind `127.0.0.1`; do not add CORS. If
a team needs shared access, put an authenticated reverse proxy in front and treat
that as a separate project, not a config flag.

## 9. Format on the server

The browser must not parse `numFmt` or month names. `displayValue()` resolves
numbers, dates and booleans once per sheet build, with the configured locale.
The same rule keeps `parseInput()` as the only place that decides what typed
text means.

## 10. Two test levels, both cheap

- `test/core.test.mjs` is dependency-free: addressing, formats, CSV, merges,
  config.
- `test/workbook.test.mjs` uses `exceljs`: open, edit, undo, redo, structure,
  style, save, reopen.

No browser and no server are needed for either. A UI change is verified with one
browser smoke pass, not with a test framework.

## 11. Verify the artifact, not the generator

`scaffold.mjs` printing "wrote 20 files" proves nothing. `verify.mjs` checks the
file list, core parity, syntax, placeholders, config and both suites. A generated
editor is done when `verify --with-xlsx` passes and the running server answers.

## 12. Write the limits down

Macros, charts, conditional formats, rich text, single-line editing, no
concurrency, no auth. A limit named in the README is a design decision; an
unnamed one is an incident.

## Security checklist

- [ ] `host` is `127.0.0.1`, not `0.0.0.0`.
- [ ] `resolveInside` guards open, save and static paths.
- [ ] No upload endpoint, no arbitrary `writeFile` from the body.
- [ ] No CORS headers, no wildcard origin.
- [ ] `read_only` blocks every mutation at the route layer.
- [ ] Body size is capped (16 MB).
- [ ] The browser never receives a filesystem path outside the workspace.

## Data safety checklist

- [ ] Atomic save with a temp file and rename.
- [ ] `<name>.bak` before an overwrite.
- [ ] Save is explicit, never per keystroke.
- [ ] Dirty state is visible and `beforeunload` warns.
- [ ] Undo covers values, styles, merges and structure.
- [ ] The workbook is reopened after save in the test, not assumed.

## Performance checklist

- [ ] Sparse cells, no dense matrix.
- [ ] Viewport-only DOM, rAF-throttled scroll.
- [ ] One PATCH per paste or edit, not per cell.
- [ ] No full-sheet re-render per keystroke; render on commit.
- [ ] `computeMetrics` runs on sheet load, not on scroll.
- [ ] Over ~50k cells, add a delta response before adding more DOM tricks.

## Extending safely

1. Add the op case to `applyOp`.
2. Add its inverse to `captureInverse` (region snapshot for value/style ops,
   opposite splice for structure ops).
3. Add the button or key to `public/app.mjs`.
4. Add a `test/workbook.test.mjs` case that applies, undoes, saves and reopens.
5. Run `verify.mjs --with-xlsx` on a fresh scaffold.

## Anti-patterns

- `exceljs` in the browser to "avoid an API".
- `fetch` per cell while typing.
- Storing the selection as A1 strings and re-parsing on every render.
- Rebuilding the whole sheet model on the client from raw values.
- Saving into the project's `src/` or overwriting a workbook without a backup.
- Copying the generated `src/core` back into a project by hand.
- A test that asserts the generator's console output instead of the generated
  files.
