---
name: data-editor
description: "Generates a local spreadsheet editor into any project: an exceljs server over a pure sheet model, a zero-build browser grid with formulas, styles, merged ranges, undo and CSV/xlsx save, plus the verification gate and the development references. Use when a project needs to view or edit xlsx/csv data in the browser without a framework or a build step. Triggers: data editor, excel editor, xlsx editor, spreadsheet editor, generate data editor, data-editor scaffold, редактировать excel, редактор таблиц, редактор xlsx, сгенерировать редактор данных."
author: "Vectorfield4 (Kuksov Filipp)"
version: "1.0.0"
license: "MIT"
---

# Data editor

Builds a spreadsheet editor that lives inside a project and edits the project's
own `.xlsx` and `.csv` files. Two modes, one codebase:

- **Generate** a new editor into a project with `scripts/scaffold.mjs`.
- **Develop** an existing generated editor by following `references/`; the pure
  core stays identical across projects because it is copied from `lib/data-editor`.

The editor is deliberately small: `node:http` on the server, `exceljs` for the
file format, and a browser grid with no framework and no bundler. That is what
makes it portable to every repository without touching its stack.

## Frontmatter

The YAML block at the top of this file is the skill's identity. Every key is
read by OpenCode or by the repository's review flow.

| Key | Required | Meaning |
| --- | --- | --- |
| `name` | yes | Kebab-case id, equal to the directory name. Tools call the skill by it. |
| `description` | yes | One paragraph: what the skill does, when to use it, and the trigger phrases. This is the only text the router sees before loading the skill. |
| `author` | yes | `Vectorfield4 (Kuksov Filipp)`. Appears in generated READMEs and in the status bar of every generated editor. |
| `version` | yes | Semantic version of the skill. Bump it when templates or references change. |
| `license` | yes | MIT, matching the repository root. |

Quotes are required around `description` (it contains colons) and around
`author` (it contains parentheses). `name` stays unquoted. Do not add a
`triggers` key: triggers live in `description`, as the `create-skill` skill
requires. The project-side YAML (`data-editor.yaml`) is a different file and is
documented in `references/config.md`.

## Read first

- `references/architecture.md` - layers, data flow, extension points.
- `references/workbook-model.md` - the JSON sheet model every consumer shares.
- `references/xlsx-io.md` - exceljs mapping, fidelity rules, save semantics.
- `references/server-api.md` - endpoints, op schemas, error model.
- `references/grid-ui.md` - virtualization, keyboard map, clipboard contract.
- `references/best-practices.md` - the rules that keep generated editors safe.
- `references/config.md` - the `data-editor.yaml` block, field by field.
- `references/integration.md` - where to put the editor in a project, React and CI.
- `references/docker.md` - the Docker Desktop image, compose file and env overrides.
- `references/acceptance.md` - the gate and the evidence it expects.

## Generated tree

```
<project>/tools/data-editor/
  data-editor.yaml        title, author, port, workspace, open file, locale
  package.json            start and test scripts, exceljs
  bin/data-editor.mjs     entry point, reads the config, opens a browser
  src/core/               pure model, addressing, formats, CSV, config
  src/server/             exceljs adapter, sheet ops, undo, HTTP API
  public/                 index.html, app.mjs, style.css
  test/                   node:test: core and workbook round-trips
  Dockerfile              optional (--docker): node:22-alpine runtime
  docker-compose.yml      optional (--docker): loopback-only service
  .dockerignore           optional (--docker): keeps the image small
```

`src/core/*.mjs` is a byte-for-byte copy of `lib/data-editor/*.mjs` in this repo.
Never edit a generated core by hand: change the repo copy, then re-run the
scaffolder with `--force`, or port the change back and run `verify.mjs`.

## Procedure

1. Read `references/architecture.md` and `references/best-practices.md`.
2. Pick the target folder. Default is `tools/data-editor`; use `--dir` to place
   it elsewhere. Keep it self-contained: the editor must not edit the host
   project's `src/`.
3. Scaffold from the project root:

   ```
   node ~/.config/opencode/skills/data/data-editor/scripts/scaffold.mjs . \
     --open report.xlsx --locale ru
   ```

   Flags: `--dir`, `--title`, `--port`, `--locale en|ru`, `--open <path>`,
   `--read-only`, `--max-undo`, `--author`, `--docker`, `--force`, `--dry-run`,
   `--json`.
4. Install and start:

   ```
   cd tools/data-editor
   npm install
   npm start
   ```

   Or, with `--docker`, run it in Docker Desktop instead (see
   `references/docker.md`):

   ```
   cd tools/data-editor
   docker compose up -d --build
   ```

   The compose file publishes `127.0.0.1:<port>` only and mounts the project root
   at `/workspace`; `DATA_EDITOR_ROOT`, `DATA_EDITOR_PORT`, `DATA_EDITOR_HOST`
   and `DATA_EDITOR_NO_OPEN` override the config inside the container.

5. Verify, do not trust:

   ```
   node ~/.config/opencode/skills/data/data-editor/scripts/verify.mjs . --with-xlsx
   ```

   It checks the file list, the rendered config, core parity, syntax, unrendered
   placeholders, and runs both generated test suites.
6. Smoke the running editor: open a sheet, edit a cell, undo, redo, save, and
   confirm the `.bak` file and a reopened workbook. `references/acceptance.md`
   has the exact requests and the pass conditions.
7. Hand over with `references/integration.md`: how the project starts the
   editor, who owns the workbook, and the loopback-only rule.

## Invariants

- The browser never imports `exceljs`. It imports only `src/core/*`.
- Every mutation is an op; every op has an inverse; undo restores formatting.
- Saves are atomic (temp file + rename) and keep `<file>.bak`.
- The server binds `127.0.0.1` and has no auth. In Docker it binds `0.0.0.0`
  inside the container, but the compose file publishes it on `127.0.0.1` only.
  It is a local tool, never a deployed service.
- `read_only: true` turns every mutating endpoint into `403`.
- The workspace is a containment boundary: no request path escapes it.
- A cell shows formatted text from the server; the raw value and formula stay
  available for editing and copying.

## Failure modes

- `verify.mjs` reports core drift: someone edited a generated `src/core` copy.
  Re-scaffold with `--force` or port the change to `lib/data-editor`.
- `verify.mjs` reports a placeholder: a template gained `{{X}}` without a value
  in `scripts/scaffold.mjs`. Add the variable or remove it from the template.
- The editor opens and the grid is empty: check `/api/health` and the browser
  console. A named-export mismatch in `app.mjs` fails the module before boot;
  `node --check` cannot see it, a browser smoke test can.
- Save fails with `EBUSY`: Excel has the file open. Close it; the temp write
  already refused, so the original is intact.
- A macro book lost its macros: `exceljs` does not preserve `vbaProject.bin`.
  Edit an `.xlsx` copy and document it.
- Undo skips a step: an op without `captureInverse` was added. Add the inverse
  case and a test in `test/workbook.test.mjs`.

## Acceptance criteria

- [ ] `scaffold.mjs` wrote the 20 files and printed the workspace path.
- [ ] `verify.mjs --with-xlsx` passes: config, parity, syntax, both suites.
- [ ] The server answers `/api/health` with `ok: true` and opens the configured
      workbook.
- [ ] A cell edit reaches the server model, undo reverts it, redo reapplies it.
- [ ] Save writes the workbook, creates `<file>.bak`, and a reopen shows the edit.
- [ ] `read_only: true` returns `403` on `PATCH`, `POST /api/save` and undo.
- [ ] `GET /api/export?format=csv` returns the sheet with a BOM.
- [ ] The grid renders in a browser with no console errors, sheet tabs work, and
      the status bar shows the configured author.
- [ ] The project README or the handover names the editor folder, the start
      command and the workbook it owns.
- [ ] `npm test` in the skills repo passes, including `test/data-editor.test.mjs`.

Author: Vectorfield4 (Kuksov Filipp).
