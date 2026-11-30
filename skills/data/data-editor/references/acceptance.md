# Acceptance

A generated editor is accepted only when every gate below passes and the evidence
is attached to the handover. "The scaffolder said it wrote files" is not a gate.

## Gate 1: the artifact

```bash
node ~/.config/opencode/skills/data/data-editor/scripts/verify.mjs <editor-dir>
```

Pass conditions:

- every required file exists (20, or 23 with `--docker`);
- config parses, `author` is non-empty;
- `src/core/*` is byte-identical to `lib/data-editor/*` (no drift);
- no `.tmpl` suffix and no `{{PLACEHOLDER}}` left;
- `node --check` passes on every module;
- `test/core.test.mjs` passes.

## Gate 2: the workbook layer

```bash
cd <editor-dir>
npm install
node ~/.config/opencode/skills/data/data-editor/scripts/verify.mjs . --with-xlsx
```

Pass conditions:

- `test/core.test.mjs` passes;
- `test/workbook.test.mjs` passes: open, edit, undo, redo, insert row, save,
  reopen, style round-trip.

## Gate 3: the running server

Start it with `--no-open` so the check owns the browser step:

```bash
cd <editor-dir>
node bin/data-editor.mjs --no-open --port 4399
```

Then, from another terminal:

```bash
curl http://127.0.0.1:4399/api/health
```

Pass conditions:

- `ok: true`, `open: true`, `readOnly` matches the config;
- `GET /api/config` returns the configured `author` and `title`;
- `GET /api/files` lists the workbook;
- `GET /api/sheets/<name>` returns cells, merges and widths;
- `GET /` returns 200 and `/app.mjs`, `/style.css`, `/core/model.mjs` return 200.

## Gate 4: the edit loop

Use a throwaway copy of the workbook. The exact sequence:

1. `PATCH /api/sheets/<name>` with one `setCells` item. The response model shows
   the new `text`.
2. `POST /api/undo`. The old value returns.
3. `POST /api/redo`. The new value returns.
4. `POST /api/save`. `saved.bytes > 0`.
5. The file's `<name>.bak` exists.
6. Reopen the workbook with `exceljs` and read the edited cell: the value,
   merge and style survived.

Minimal script with no dependencies beyond the editor:

```js
const base = "http://127.0.0.1:4399";
const cfg = await (await fetch(`${base}/api/config`)).json();
const sheet = cfg.workbook.sheets[0].name;
const url = `${base}/api/sheets/${encodeURIComponent(sheet)}`;
const patch = (ops) => fetch(url, {
  method: "PATCH",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ ops, label: "acceptance" }),
}).then((r) => r.json());

await patch([{ op: "setCells", cells: [{ r: 0, c: 0, v: "OK", t: "s" }] }]);
await fetch(`${base}/api/undo`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
await fetch(`${base}/api/redo`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
console.log(await (await fetch(`${base}/api/save`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).json());
```

## Gate 5: the browser

Open `http://127.0.0.1:<port>/`. Pass conditions:

- no console error; the grid renders the first sheet and the tabs list every
  sheet;
- the status bar shows the configured author and the sheet size;
- clicking a cell, typing and pressing Enter updates the cell and the dirty dot;
- `Ctrl+Z` reverts it; `Ctrl+S` clears the dirty dot and prints a toast;
- the file picker opens a second workbook;
- with `locale: ru`, the toolbar titles and the empty state are Russian.

A screenshot and the console log are the evidence.

## Gate 6: the boundaries

- `read_only: true` returns `403` for PATCH, save, undo and import; the UI
  disables the buttons.
- `POST /api/open` with `../../etc/passwd` or an absolute path returns `403`.
- `GET /../package.json` returns 404 or 403, never the host file.
- A body over 16 MB returns `413`.
- A second server pointed at the same file is not started; one editor per file.

## Gate 7: Docker Desktop (only with --docker)

```bash
cd <editor-dir>
docker compose up -d --build
docker compose ps
curl -fsS http://127.0.0.1:<port>/api/health
```

Pass conditions:

- `docker compose ps` reports `healthy`;
- `/api/health` returns `ok: true` and the mounted workspace;
- the port is published on `127.0.0.1` only (`docker port`);
- an edit and a save reach the host workbook and create `<file>.bak`;
- `docker compose down` stops the container and leaves the workbook intact.

## Handover checklist

- [ ] Gates 1 to 6 pass, with the commands and their output attached.
- [ ] `npm test` in the skills repo passes, including `test/data-editor.test.mjs`.
- [ ] `data-editor.yaml` names the workbook, the workspace and the locale.
- [ ] The project README or a note names the editor folder, the start command
      and the `.bak` location.
- [ ] Limits are written down: macros, charts, conditional formats, rich text,
      single editor per file, no auth.
- [ ] `verify.mjs` is part of the project's checks or its CI.
