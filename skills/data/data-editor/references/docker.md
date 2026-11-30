# Docker Desktop

The generated editor can run in a container without changing the host project.
The image holds Node and `exceljs`, the project stays on the host, and only the
editor's port is published on loopback.

## Scaffold

```bash
node .../scripts/scaffold.mjs . --docker --open report.xlsx --locale ru
```

`--docker` adds three files next to the editor:

| File | Purpose |
| --- | --- |
| `Dockerfile` | `node:22-alpine`, `npm install --omit=dev`, copies `bin/`, `src/core/`, `src/server/`, `public/`, `data-editor.yaml` |
| `docker-compose.yml` | one `editor` service, binds the project root at `/workspace`, publishes `127.0.0.1:<port>` |
| `.dockerignore` | keeps `node_modules`, tests, README and the compose files out of the build context |

## Start

```bash
cd tools/data-editor
docker compose up -d --build
docker compose logs -f
```

Open `http://localhost:<port>/`. Stop with `docker compose down`.

## How the container differs

The generated `bin/data-editor.mjs` reads `data-editor.yaml`, then applies four
environment overrides so the same file works on the host and in the container:

| Variable | Effect |
| --- | --- |
| `DATA_EDITOR_ROOT` | absolute workspace; `/workspace` in the compose file |
| `DATA_EDITOR_PORT` | listening port |
| `DATA_EDITOR_HOST` | `0.0.0.0` inside the container |
| `DATA_EDITOR_NO_OPEN` | `1` disables the browser launch |

The compose file sets all four. `workspace: "../.."` in `data-editor.yaml` stays
for the host run and is ignored by the container through `DATA_EDITOR_ROOT`.

## Workbooks and backups

`.:/workspace` is read-write. Edits and `<file>.bak` land in the project, not in
the image. Mount the project root, not one file, so the file picker, exports and
backups all work.

## Health

Both the image and the compose service probe `/api/health`:

```bash
docker inspect --format '{{.State.Health.Status}}' <container>
curl -fsS http://127.0.0.1:<port>/api/health
```

## Adopting a hand-written editor

`med-login-ai` keeps its editor in `src/` and its compose file at the project
root. The same shape works here: scaffold with `--dir src --docker`, keep the
compose file beside the editor, and mount the project root (`..` from `src`) at
`/workspace`.

Do not copy the old server core: scaffold from `lib/data-editor`, then port only
the project-specific server behavior.

## Do not

- Publish the editor on `0.0.0.0` or a public interface.
- Run two editors that save the same workbook.
- Bake workbooks into the image.
