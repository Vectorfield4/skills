// CSV: serialization and parsing. Pure module, runs in Node and the browser.
// Writing follows RFC 4180; parsing tolerates unclosed quotes and mixed line endings.

import { getCell } from "./model.mjs";

export const DELIMITERS = [",", ";", "\t"];

function needsQuotes(value, delimiter) {
  if (value === "") return false;
  return value.includes(delimiter) || value.includes('"') || value.includes("\n") || value.includes("\r");
}

function quote(value) {
  return `"${value.replace(/"/g, '""')}"`;
}

/** Array of rows -> CSV text. */
export function rowsToCsv(rows, options = {}) {
  const delimiter = options.delimiter ?? ",";
  const lineEnding = options.lineEnding ?? "\r\n";
  const lines = [];
  for (const row of rows) {
    const cells = [];
    for (const value of row) {
      const text = value == null ? "" : String(value);
      cells.push(needsQuotes(text, delimiter) ? quote(text) : text);
    }
    lines.push(cells.join(delimiter));
  }
  return lines.join(lineEnding) + (lines.length ? lineEnding : "");
}

export function detectDelimiter(text) {
  const sample = String(text).slice(0, 20000).split(/\r?\n/).slice(0, 20).join("\n");
  let best = ",";
  let bestScore = -1;
  for (const delimiter of DELIMITERS) {
    const score = sample.split(delimiter).length;
    if (score > bestScore) {
      best = delimiter;
      bestScore = score;
    }
  }
  return best;
}

/** CSV text -> array of rows (every value is a string). */
export function parseCsv(text, options = {}) {
  const source = String(text ?? "").replace(/^\uFEFF/, "");
  const delimiter = options.delimiter ?? detectDelimiter(source);
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  let i = 0;

  const pushField = () => {
    row.push(field);
    field = "";
  };
  const pushRow = () => {
    pushField();
    rows.push(row);
    row = [];
  };

  while (i < source.length) {
    const ch = source[i];
    if (inQuotes) {
      if (ch === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      field += ch;
      i += 1;
      continue;
    }
    if (ch === '"' && field === "") {
      inQuotes = true;
      i += 1;
      continue;
    }
    if (ch === delimiter) {
      pushField();
      i += 1;
      continue;
    }
    if (ch === "\r") {
      if (source[i + 1] === "\n") i += 1;
      pushRow();
      i += 1;
      continue;
    }
    if (ch === "\n") {
      pushRow();
      i += 1;
      continue;
    }
    field += ch;
    i += 1;
  }
  if (field !== "" || row.length > 0) pushRow();

  // Drop trailing fully empty rows: a common export artifact.
  while (rows.length && rows[rows.length - 1].every((value) => value === "")) rows.pop();
  return rows;
}

/** Cell value as it should land in CSV. */
export function cellToCsvValue(cell) {
  if (!cell) return "";
  if (cell.f) return `=${cell.f}`;
  if (cell.t === "b") return cell.v ? "TRUE" : "FALSE";
  if (cell.t === "n") return Number.isFinite(Number(cell.v)) ? String(Number(cell.v)) : String(cell.v ?? "");
  if (cell.t === "d") return String(cell.v ?? "");
  return String(cell.v ?? "");
}

/** Sheet model -> rows. Empty cells become empty fields. */
export function sheetToRows(sheet) {
  const rows = [];
  const rowCount = Math.max(sheet.rowCount ?? 0, 1);
  const colCount = Math.max(sheet.colCount ?? 0, 1);
  for (let r = 0; r < rowCount; r += 1) {
    const row = [];
    for (let c = 0; c < colCount; c += 1) {
      row.push(cellToCsvValue(getCell(sheet, r, c)));
    }
    rows.push(row);
  }
  return rows;
}

export function sheetToCsv(sheet, options = {}) {
  const text = rowsToCsv(sheetToRows(sheet), options);
  return options.bom ? "\uFEFF" + text : text;
}
