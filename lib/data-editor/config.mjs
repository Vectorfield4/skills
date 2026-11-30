// data-editor.yaml: a flat, strictly validated config next to the generated editor.
//
// Every key is a scalar. Unknown keys stop the run, indentation and lists are
// rejected, and the parser is inlined so the generated editor has no YAML
// dependency and no import back into the skills repo.

import { resolve } from "node:path";

export const CONFIG_NAME = "data-editor.yaml";

export const DEFAULTS = {
  title: "Data editor",
  author: "Vectorfield4 (Kuksov Filipp)",
  port: 4317,
  host: "127.0.0.1",
  workspace: "../..",
  open: null,
  read_only: false,
  backup: true,
  max_undo: 60,
  locale: "en",
};

const KEYS = Object.keys(DEFAULTS);
const LOCALES = new Set(["en", "ru"]);
const KEY = /^[A-Za-z_][A-Za-z0-9_.-]*$/;

function parseScalar(raw, lineNumber) {
  const text = String(raw ?? "").trim();
  if (text === "" || text === "null" || text === "~") return null;
  if (text === "true") return true;
  if (text === "false") return false;
  if (/^-?\d+(\.\d+)?$/.test(text)) return Number(text);
  if (text.startsWith('"')) {
    if (!text.endsWith('"') || text.length < 2) throw new Error(`line ${lineNumber}: unterminated string`);
    return text.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, "\\");
  }
  if (text.startsWith("'")) {
    if (!text.endsWith("'") || text.length < 2) throw new Error(`line ${lineNumber}: unterminated string`);
    return text.slice(1, -1);
  }
  return text;
}

/** Parses a flat `key: value` document. Comments start with #. */
export function parseFlatYaml(text) {
  const out = {};
  const lines = String(text ?? "").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").split("\n");

  lines.forEach((line, index) => {
    const lineNumber = index + 1;
    if (line.trim() === "" || line.trim().startsWith("#")) return;
    if (/^\s/.test(line)) {
      throw new Error(`line ${lineNumber}: indented lines are not allowed, the config is flat`);
    }
    if (line.trim().startsWith("- ")) throw new Error(`line ${lineNumber}: lists are not allowed`);
    const at = line.indexOf(":");
    if (at === -1) throw new Error(`line ${lineNumber}: expected "key: value"`);
    const key = line.slice(0, at).trim();
    if (!KEY.test(key)) throw new Error(`line ${lineNumber}: bad key "${key}"`);
    if (key in out) throw new Error(`line ${lineNumber}: duplicate key "${key}"`);
    out[key] = parseScalar(line.slice(at + 1), lineNumber);
  });

  return out;
}

export function parseConfig(text) {
  return validateConfig({ ...DEFAULTS, ...parseFlatYaml(text) });
}

export function validateConfig(input) {
  const unknown = Object.keys(input).filter((key) => !KEYS.includes(key));
  if (unknown.length) throw new Error(`unknown config keys: ${unknown.join(", ")}`);

  const config = { ...DEFAULTS, ...input };

  if (typeof config.title !== "string" || config.title.trim() === "") {
    throw new Error("title must be a non-empty string");
  }
  if (typeof config.author !== "string" || config.author.trim() === "") {
    throw new Error("author must be a non-empty string");
  }
  if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535) {
    throw new Error("port must be an integer between 1 and 65535");
  }
  if (typeof config.host !== "string" || config.host.trim() === "") {
    throw new Error("host must be a non-empty string");
  }
  if (typeof config.workspace !== "string" || config.workspace.trim() === "") {
    throw new Error("workspace must be a path string relative to the editor directory");
  }
  if (config.open != null && (typeof config.open !== "string" || config.open.trim() === "")) {
    throw new Error("open must be a workbook path or absent");
  }
  for (const key of ["read_only", "backup"]) {
    if (typeof config[key] !== "boolean") throw new Error(`${key} must be true or false`);
  }
  if (!Number.isInteger(config.max_undo) || config.max_undo < 5 || config.max_undo > 500) {
    throw new Error("max_undo must be an integer between 5 and 500");
  }
  if (!LOCALES.has(config.locale)) {
    throw new Error(`locale must be one of: ${[...LOCALES].join(", ")}`);
  }

  config.title = config.title.trim();
  config.author = config.author.trim();
  config.host = config.host.trim();
  config.workspace = config.workspace.trim();
  config.open = config.open == null ? null : config.open.trim();

  return config;
}

/** Absolute workspace root for a config file that lives in `editorDir`. */
export function resolveWorkspace(config, editorDir) {
  return resolve(editorDir, config.workspace);
}
