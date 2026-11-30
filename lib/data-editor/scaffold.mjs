// Scaffolder for the data-editor skill: plan every file, then write it.
//
// The pure core (cellref, model, format, csv, merge-ops) is copied byte for byte
// from lib/data-editor, so every generated editor runs the same tested code.
// Templates carry .tmpl and are rendered with {{VARS}}.

import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";

export const CORE_FILES = ["cellref.mjs", "model.mjs", "format.mjs", "csv.mjs", "merge-ops.mjs", "config.mjs"];

export const TEMPLATE_SUFFIX = ".tmpl";

/** Templates that only ship when the editor is also containerized (--docker). */
export const DOCKER_TEMPLATES = new Set(["Dockerfile", "docker-compose.yml", ".dockerignore"]);

const PLACEHOLDER = /\{\{([A-Z0-9_]+)\}\}/g;

export function listTemplates(templatesDir) {
  const out = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) {
        walk(full);
      } else if (full.endsWith(TEMPLATE_SUFFIX)) {
        out.push(full);
      }
    }
  };
  walk(templatesDir);
  return out.sort();
}

export function renderTemplate(text, vars) {
  const missing = new Set();
  const rendered = String(text).replace(PLACEHOLDER, (_match, key) => {
    if (!(key in vars)) {
      missing.add(key);
      return "";
    }
    return String(vars[key]);
  });
  if (missing.size) throw new Error(`template placeholders without a value: ${[...missing].join(", ")}`);
  return rendered;
}

/** Relative output path for a template file: dir/name.mjs.tmpl -> dir/name.mjs */
export function outputPathFor(templateFile, templatesDir) {
  return relative(templatesDir, templateFile).split(sep).join("/").replace(/\.tmpl$/, "");
}

/**
 * Builds the write plan without touching the disk.
 * @returns {{files: Array<{path: string, content: string, source: string}>, conflicts: string[]}}
 */
export function planScaffold({ templatesDir, coreDir, targetDir, vars, force = false, docker = false }) {
  const files = [];

  for (const name of CORE_FILES) {
    const source = join(coreDir, name);
    if (!existsSync(source)) throw new Error(`core module missing: ${source}`);
    files.push({
      path: `src/core/${name}`,
      content: readFileSync(source, "utf8"),
      source,
    });
  }

  for (const templateFile of listTemplates(templatesDir)) {
    const outputPath = outputPathFor(templateFile, templatesDir);
    if (!docker && DOCKER_TEMPLATES.has(outputPath)) continue;
    files.push({
      path: outputPath,
      content: renderTemplate(readFileSync(templateFile, "utf8"), vars),
      source: templateFile,
    });
  }

  files.sort((a, b) => a.path.localeCompare(b.path));

  const conflicts = force
    ? []
    : files.filter((file) => existsSync(join(targetDir, file.path))).map((file) => file.path);

  return { files, conflicts };
}

/** Writes a plan. Refuses to overwrite unless force is true. */
export function writeScaffold(plan, targetDir) {
  if (plan.conflicts.length) {
    throw new Error(`refusing to overwrite: ${plan.conflicts.join(", ")} (pass --force)`);
  }
  for (const file of plan.files) {
    const absolute = join(targetDir, file.path);
    mkdirSync(dirname(absolute), { recursive: true });
    writeFileSync(absolute, file.content, "utf8");
  }
  return plan.files.map((file) => file.path);
}

export function scaffold(options) {
  const plan = planScaffold(options);
  if (options.dryRun) return { plan, written: [] };
  return { plan, written: writeScaffold(plan, options.targetDir) };
}
