# data-editor

Generates a local spreadsheet editor into any project. The editor opens `.xlsx`
and `.csv` from the project workspace, edits values and formulas, keeps styles,
merges and structure, undoes exactly, and saves atomically with a backup.

- `SKILL.md` - the procedure and the gates.
- `references/` - architecture, model, xlsx I/O, API, grid, best practices,
  config, integration, acceptance.
- `scripts/scaffold.mjs` - writes the editor into a project.
- `scripts/verify.mjs` - checks the generated artifact and runs its tests.
- `templates/` - the server, the zero-build grid, the config and the tests.
- `lib/data-editor/` in the repo root - the pure core copied into every editor.

## Quick start

```bash
node scripts/scaffold.mjs C:\repos\my-project --open report.xlsx --locale ru
cd C:\repos\my-project\tools\data-editor
npm install
npm start
node ~/.config/opencode/skills/data/data-editor/scripts/verify.mjs . --with-xlsx
```

Open `http://127.0.0.1:4317/`. Edit, `Ctrl+S`, and the workbook on disk changes;
the previous version stays next to it as `<name>.bak`.

## Docker Desktop

```bash
node scripts/scaffold.mjs C:\repos\my-project --docker --open report.xlsx --locale ru
cd C:\repos\my-project\tools\data-editor
docker compose up -d --build     # http://localhost:4317
```

The compose file publishes on `127.0.0.1` only and mounts the project root at
`/workspace`, so edits and `.bak` files stay on the host. See
`references/docker.md`.

## Why it is shaped this way

- The browser never imports `exceljs`; it imports a pure model shared with the
  server, so display and parsing cannot drift.
- Every change is an invertible op, so undo restores formatting exactly.
- Saves are atomic and backed up, because a spreadsheet is usually the only copy
  of the data.
- The server is loopback-only and unauthenticated by design; it is a local tool.

Author: Vectorfield4 (Kuksov Filipp). License: MIT.
