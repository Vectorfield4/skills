#!/usr/bin/env node
// Checks a generated data editor instead of trusting the generator.
//
//   node scripts/verify.mjs C:\repos\my-project\tools\data-editor
//   node scripts/verify.mjs . --with-xlsx
//
// Checks: required files, rendered templates, config, core parity with
// lib/data-editor, node --check on every module, and the generated core test.
// --with-xlsx also runs the exceljs workbook test (needs npm install).

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { isEntryPoint, parseFlags } from "#lib/cli.mjs";
import { parseConfig } from "#lib/data-editor/config.mjs";
import { CORE_FILES } from "#lib/data-editor/scaffold.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CORE_DIR = path.resolve(HERE, "..", "..", "..", "..", "lib", "data-editor");

const REQUIRED = [
  "data-editor.yaml",
  "package.json",
  "README.md",
  "bin/data-editor.mjs",
  "public/index.html",
  "public/app.mjs",
  "public/style.css",
  "test/core.test.mjs",
  "test/workbook.test.mjs",
  "src/server/app.mjs",
  "src/server/cells.mjs",
  "src/server/files.mjs",
  "src/server/sheet-ops.mjs",
  "src/server/workbook.mjs",
  ...CORE_FILES.map((name) => `src/core/${name}`),
];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules") continue;
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function runNode(args, cwd) {
  const result = spawnSync(process.execPath, args, { cwd, encoding: "utf8" });
  return {
    ok: result.status === 0,
    status: result.status,
    output: `${result.stdout ?? ""}${result.stderr ?? ""}`.trim(),
  };
}

function check(editorDir, withXlsx) {
  const failures = [];
  const notes = [];
  const fail = (message) => failures.push(message);

  for (const relative of REQUIRED) {
    if (!existsSync(path.join(editorDir, relative))) fail(`missing ${relative}`);
  }

  const configPath = path.join(editorDir, "data-editor.yaml");
  if (existsSync(configPath)) {
    try {
      const config = parseConfig(readFileSync(configPath, "utf8"));
      if (!config.author) fail("config author is empty");
      if (config.read_only) notes.push("editor is read-only");
      notes.push(`config ok: port ${config.port}, locale ${config.locale}, workspace ${config.workspace}`);
    } catch (error) {
      fail(`config: ${error.message}`);
    }
  }

  for (const name of CORE_FILES) {
    const source = path.join(CORE_DIR, name);
    const copy = path.join(editorDir, "src", "core", name);
    if (!existsSync(source) || !existsSync(copy)) continue;
    if (readFileSync(source, "utf8") !== readFileSync(copy, "utf8")) {
      fail(`core drift: src/core/${name} differs from lib/data-editor/${name}`);
    }
  }

  let files = [];
  try {
    files = walk(editorDir);
  } catch (error) {
    fail(`cannot read editor tree: ${error.message}`);
  }

  for (const file of files) {
    if (file.endsWith(".tmpl")) fail(`template suffix left in ${path.relative(editorDir, file)}`);
    if (!/\.(mjs|js|json|md|html|css|yaml|txt)$/.test(file)) continue;
    const text = readFileSync(file, "utf8");
    if (/\{\{[A-Z0-9_]+\}\}/.test(text)) fail(`unrendered placeholder in ${path.relative(editorDir, file)}`);
  }

  const modules = files.filter((file) => file.endsWith(".mjs"));
  for (const file of modules) {
    const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
    if (result.status !== 0) fail(`syntax: ${path.relative(editorDir, file)}: ${result.stderr.trim().split("\n")[0]}`);
  }
  notes.push(`syntax checked: ${modules.length} modules`);

  if (existsSync(path.join(editorDir, "test", "core.test.mjs"))) {
    const result = runNode(["--test", "test/core.test.mjs"], editorDir);
    if (!result.ok) fail(`core test failed: ${result.output.slice(-800)}`);
    else notes.push("core test passed");
  }

  if (withXlsx) {
    if (!existsSync(path.join(editorDir, "node_modules", "exceljs"))) {
      fail("--with-xlsx needs npm install in the editor folder");
    } else {
      const result = runNode(["--test"], editorDir);
      if (!result.ok) fail(`workbook test failed: ${result.output.slice(-1200)}`);
      else notes.push("workbook test passed");
    }
  }

  return { editorDir, failures, notes };
}

function main() {
  const args = parseFlags(process.argv.slice(2), {
    "with-xlsx": "boolean",
    json: "boolean",
  });
  const editorDir = path.resolve(args._[0] ?? "tools/data-editor");
  if (!existsSync(editorDir)) throw new Error(`editor folder does not exist: ${editorDir}`);

  const report = check(editorDir, Boolean(args["with-xlsx"]));

  if (args.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`data editor: ${report.editorDir}`);
    for (const note of report.notes) console.log(`  ok   ${note}`);
    for (const failure of report.failures) console.log(`  FAIL ${failure}`);
    console.log(report.failures.length ? `\n${report.failures.length} failure(s)` : "\nall checks passed");
  }

  process.exit(report.failures.length ? 1 : 0);
}

if (isEntryPoint(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(`[data-editor verify] ${error.message}`);
    process.exit(1);
  }
}
