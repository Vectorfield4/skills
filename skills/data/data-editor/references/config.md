# Config: `data-editor.yaml`

The project-side YAML block. It sits next to the generated editor, is parsed by
`src/core/config.mjs`, and is validated line by line: unknown keys, indentation,
lists and duplicate keys stop the run with a line number.

This is not the skill frontmatter. The SKILL.md YAML block is described in
`SKILL.md`, section "Frontmatter".

## Full block

```yaml
# Local data editor config. Flat scalars only, unknown keys stop the run.
# Paths are relative to this folder. Comments start with #.

title: "MedLoginAI data editor"
author: "Vectorfield4 (Kuksov Filipp)"
host: "127.0.0.1"
port: 4317
workspace: "../.."
open: "MedLoginAI_rynok_rentgenologii_RF.xlsx"
read_only: false
backup: true
max_undo: 60
locale: "ru"
```

## Fields

| Key | Type | Default | Rule |
| --- | --- | --- | --- |
| `title` | string | project name + " data editor" | window title, non-empty |
| `author` | string | `Vectorfield4 (Kuksov Filipp)` | status bar line, non-empty |
| `host` | string | `127.0.0.1` | keep it loopback; no auth exists |
| `port` | integer | `4317` | 1..65535 |
| `workspace` | string | `"../.."` | relative to the editor folder; the picker and save are contained here |
| `open` | string or `null` | `null` | workbook opened at start, relative to the workspace |
| `read_only` | boolean | `false` | blocks every mutating endpoint |
| `backup` | boolean | `true` | keep `<file>.bak` before an overwrite |
| `max_undo` | integer | `60` | 5..500 entries per workbook |
| `locale` | `en` or `ru` | `en` | UI labels, boolean labels and month names |

## Paths

`workspace` resolves against the folder that holds `data-editor.yaml`. The
scaffolder writes the relative path from the editor folder to the project root,
so the default `tools/data-editor` gets `../..`, and a top-level `src` placement
gets `..`. `open` resolves against the workspace, not against the config file.

A path outside the workspace is rejected with `403` at request time even if the
config names it.

## Examples

Analyst reviews a report, never edits:

```yaml
title: "Q3 report"
port: 4317
workspace: "../.."
open: "reports/q3.xlsx"
read_only: true
locale: "ru"
```

Editor with a deep undo stack and no backup (a disposable export):

```yaml
title: "CSV cleanup"
port: 4400
workspace: ".."
open: "export.csv"
backup: false
max_undo: 200
locale: "en"
```

No file at start, pick in the browser:

```yaml
title: "Scratch"
workspace: "../.."
open: null
```

## CLI overrides

`bin/data-editor.mjs` reads the config, then allows one-run overrides:

```bash
node bin/data-editor.mjs --open other.xlsx --port 4500 --no-open
node bin/data-editor.mjs --config path/to/other.yaml
```

Only `open`, `port` and the config path are overridable. Everything else is a
deliberate file edit, so the next run cannot silently change the workspace or
the read-only flag.

## Changing the config safely

1. Edit the YAML, keep it flat.
2. Run `node scripts/verify.mjs <editor-dir>`: it parses the config and fails on
   an unknown key or a bad range.
3. Restart the server; there is no hot reload.
4. If `read_only` changed, confirm both directions: `PATCH` returns `200` when
   off and `403` when on.
