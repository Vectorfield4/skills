# Integration

Where the editor lives in a project, how a project starts it, and what stays out
of it.

## Placement

Default: `<project>/tools/data-editor/`. The editor is a tool, not product code.

- It must not edit the host project's `src/` or depend on its framework.
- It must not be imported by the application bundle.
- `data-editor.yaml` names the workbook and the workspace (the project root by
  default), so the editor reaches data without copying it.

Use `--dir` only when a project has a strong convention:

```bash
node .../scaffold.mjs . --dir src                     # med-login-ai style
node .../scaffold.mjs . --dir tools/editor --title "Report editor"
```

A `src` placement means `workspace: ".."`; the scaffolder computes it.

## Start

```bash
cd tools/data-editor
npm install
npm start
```

Add a shortcut to the project's `package.json` when the editor is used daily:

```json
{
  "scripts": {
    "data-editor": "npm --prefix tools/data-editor start"
  }
}
```

Keep the editor's own `package.json`: it pins `exceljs` and keeps the tool's
dependencies out of the host lockfile.

## React or Astro projects

Two supported paths:

1. **Keep the built-in UI.** Start the server and open the URL; a React app does
   not need to know it exists. This is the default and the least coupled.
2. **Build a custom shell.** Import `/core/*.mjs` from `src/core` into the app,
   keep the HTTP contract, and render your own grid. The core is framework-free;
   components only need `buildMergeMap`, `cellDisplay`, `cellInputValue` and the
   op POST. Do not import `exceljs` into the client bundle.

In Astro, do not render the editor as an island in a public page. It is a local
tool with no auth.

## Docker Desktop

Use `--docker` to add a `Dockerfile`, `docker-compose.yml` and `.dockerignore`
next to the editor. The compose file publishes the port on `127.0.0.1` only and
mounts the project root at `/workspace`. The same `data-editor.yaml` keeps
working on the host; the container overrides the workspace, host and port
through `DATA_EDITOR_*` environment variables. See `references/docker.md`.

## Reverse proxy

If a proxy is unavoidable, put it in front of the loopback port and terminate
auth there. The editor itself stays unchanged:

```
https://editor.internal/report/  ->  http://127.0.0.1:4317/
```

Requirements: same-origin so the browser sends the session, no caching of
`/api/*`, and the proxy must not expose `/api/*` without auth. Do not add CORS to
the editor.

## CI

`verify.mjs` is safe in a pipeline: it needs Node and the generated editor, not a
browser or a server.

```yaml
- run: npm --prefix tools/data-editor install
- run: node ~/.config/opencode/skills/data/data-editor/scripts/verify.mjs tools/data-editor --with-xlsx
```

Pin the skill repository version in CI, or vendor the check into the project if
CI does not mount `~/.config/opencode`.

## Using the core outside the editor

The pure modules are useful in scripts and tests:

```js
import { a1ToRange, rangeToA1 } from "./tools/data-editor/src/core/cellref.mjs";
import { parseCsv, sheetToCsv } from "./tools/data-editor/src/core/csv.mjs";
import { parseInput, displayValue } from "./tools/data-editor/src/core/format.mjs";
```

That is how a project replaces an ad-hoc `openpyxl` script: read the file with
`exceljs`, build the model with `buildSheetModel`, transform it, write it back
with `WorkbookHandle.save`. The same code then backs the UI, so the script and
the editor cannot disagree about a cell.

## Ownership

Write it down in the project README:

- the editor folder and the start command;
- which workbook(s) it owns and whether it writes them;
- who may run it and on which port;
- the fidelity limits that matter for that file (macros, charts, conditional
  formats);
- where the `.bak` file lands and for how long it is kept.

## Adopting an existing editor

A project that already has a hand-written data editor (for example
`med-login-ai/src`) can move under the skill without a rewrite:

1. Scaffold with `--dir` at the existing folder and `--force` only once the old
   files are in git or a branch, so the diff is reviewable.
2. Compare `src/core/*` with `lib/data-editor/*`. If they differ, the repo copy
   wins; port any local fix into `lib/data-editor` first, then regenerate.
3. Keep project-specific server behavior as a thin module that imports the core;
   do not fork `sheet-ops.mjs`.
4. Run `verify.mjs <dir> --with-xlsx` and the project's own smoke test against a
   real workbook.
5. Delete the old duplicate core files in the same commit, or the next reader
   will edit the wrong copy.

## Do not

- Commit `node_modules` or a `.bak` of a large workbook unless the project
  already tracks that file.
- Bind the editor to `0.0.0.0` for convenience.
- Publish the editor beyond loopback, in Docker or on the host.
- Let two editors save the same workbook at once.
- Edit a workbook in production data without a backup and a review step.
