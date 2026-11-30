#!/usr/bin/env node
// Generates a local data editor inside a project.
//
//   node scripts/scaffold.mjs C:\repos\my-project --dir tools/data-editor --open report.xlsx
//   node scripts/scaffold.mjs C:\repos\my-project --docker
//
// The pure core is copied from lib/data-editor, so the generated editor runs the
// same tested model as every other project. Templates are rendered once; after
// that the editor belongs to the project. --docker adds a Dockerfile,
// docker-compose.yml and .dockerignore for a loopback-only Docker Desktop run.

import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { isEntryPoint, parseFlags } from "#lib/cli.mjs";
import { CONFIG_NAME } from "#lib/data-editor/config.mjs";
import { CORE_FILES, listTemplates, scaffold } from "#lib/data-editor/scaffold.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATES_DIR = path.resolve(HERE, "..", "templates");
const CORE_DIR = path.resolve(HERE, "..", "..", "..", "..", "lib", "data-editor");

export const AUTHOR = "Vectorfield4 (Kuksov Filipp)";
export const SKILL_VERSION = "1.0.0";

function slugify(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function quote(value) {
  return `"${String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

export function buildVars({ projectRoot, editorDir, title, port, maxUndo, locale, readOnly, open, author }) {
  const relativeWorkspace = path.relative(editorDir, projectRoot).split(path.sep).join("/") || ".";
  const projectName = path.basename(projectRoot);
  return {
    SLUG: `${slugify(projectName)}-data-editor`,
    TITLE: title || `${projectName} data editor`,
    AUTHOR: author || AUTHOR,
    VERSION: SKILL_VERSION,
    HOST: "127.0.0.1",
    PORT: port,
    WORKSPACE: relativeWorkspace,
    OPEN_FILE: open ? quote(open) : "null",
    READ_ONLY: readOnly ? "true" : "false",
    BACKUP: "true",
    MAX_UNDO: maxUndo,
    LOCALE: locale,
    LOCALE_HTML: locale,
    GENERATED_AT: new Date().toISOString(),
  };
}

function main() {
  const args = parseFlags(process.argv.slice(2), {
    dir: "string",
    title: "string",
    author: "string",
    port: "number",
    "max-undo": "number",
    locale: "string",
    open: "string",
    "read-only": "boolean",
    docker: "boolean",
    force: "boolean",
    "dry-run": "boolean",
    json: "boolean",
  });

  const projectRoot = path.resolve(args._[0] ?? process.cwd());
  if (!existsSync(projectRoot)) throw new Error(`project root does not exist: ${projectRoot}`);

  const editorDir = path.resolve(projectRoot, args.dir ?? "tools/data-editor");
  const vars = buildVars({
    projectRoot,
    editorDir,
    title: args.title,
    port: args.port ?? 4317,
    maxUndo: args["max-undo"] ?? 60,
    locale: args.locale ?? "en",
    readOnly: Boolean(args["read-only"]),
    open: args.open ?? null,
    author: args.author,
  });

  if (!existsSync(TEMPLATES_DIR)) throw new Error(`templates folder missing: ${TEMPLATES_DIR}`);
  if (!existsSync(CORE_DIR)) throw new Error(`core folder missing: ${CORE_DIR}`);

  const { plan, written } = scaffold({
    templatesDir: TEMPLATES_DIR,
    coreDir: CORE_DIR,
    targetDir: editorDir,
    vars,
    docker: Boolean(args.docker),
    force: Boolean(args.force),
    dryRun: Boolean(args["dry-run"]),
  });

  const report = {
    editorDir,
    workspace: path.resolve(editorDir, vars.WORKSPACE),
    files: plan.files.map((file) => file.path),
    written,
    dryRun: Boolean(args["dry-run"]),
  };

  if (args.json) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  const label = args["dry-run"] ? "would write" : "wrote";
  console.log(`${label} ${plan.files.length} files into ${editorDir}`);
  for (const file of report.files) console.log(`  ${file}`);
  console.log("");
  console.log(`config:    ${path.join(editorDir, CONFIG_NAME)}`);
  console.log(`workspace: ${report.workspace}`);
  console.log("");
  console.log("next:");
  console.log(`  cd "${editorDir}"`);
  if (args.docker) {
    console.log("  docker compose up -d --build");
    console.log(`  # http://localhost:${vars.PORT}`);
  } else {
    console.log("  npm install        # exceljs");
    console.log("  npm start");
  }
  console.log("");
  console.log(`core modules copied from lib/data-editor: ${CORE_FILES.join(", ")}`);
  console.log(`templates rendered: ${listTemplates(TEMPLATES_DIR).length}`);
}

if (isEntryPoint(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(`[data-editor scaffold] ${error.message}`);
    process.exit(1);
  }
}
