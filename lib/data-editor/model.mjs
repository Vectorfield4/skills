// Sheet model: the only shape the browser sees.
//
// {
//   name, rowCount, colCount,
//   cells: { "r:c": { v, t, f, text, style } },   // sparse, 0-based
//   colWidths: { "c": width in characters }, rowHeights: { "r": height in points },
//   merges: [ "A1:Q1" ]
// }
//
// style: { b, i, u, al, va, bg, fg, nf, wrap } - a compact grid representation.
// The browser never imports exceljs and never parses xlsx.

import { cellKey, a1ToRange, rangeToA1 } from "./cellref.mjs";

export const DEFAULT_COL_WIDTH = 12;
export const DEFAULT_ROW_HEIGHT = 21;

export function createStyle(patch = {}) {
  return {
    b: false,
    i: false,
    u: false,
    al: null,
    va: null,
    bg: null,
    fg: null,
    nf: null,
    wrap: false,
    ...patch,
  };
}

export function createCell({ v = null, t = "s", f = null, text = null, style = null } = {}) {
  return {
    v,
    t,
    f: f ?? null,
    text: text ?? (v == null ? "" : String(v)),
    style: style ? createStyle(style) : null,
  };
}

export function createSheet(name, options = {}) {
  return {
    name,
    rowCount: options.rowCount ?? 1,
    colCount: options.colCount ?? 1,
    cells: {},
    colWidths: {},
    rowHeights: {},
    merges: [],
  };
}

export function getCell(sheet, r, c) {
  return sheet.cells[cellKey(r, c)];
}

export function putCell(sheet, r, c, cell) {
  sheet.cells[cellKey(r, c)] = cell;
  if (r + 1 > sheet.rowCount) sheet.rowCount = r + 1;
  if (c + 1 > sheet.colCount) sheet.colCount = c + 1;
  return cell;
}

export function removeCell(sheet, r, c) {
  delete sheet.cells[cellKey(r, c)];
}

export function isEmptyCell(cell) {
  return !cell || (cell.v == null && !cell.f && !cell.text);
}

export function isStyledEmptyCell(cell) {
  if (!cell || !cell.style) return false;
  const s = cell.style;
  return Boolean(s.b || s.i || s.u || s.bg || s.fg || s.nf || s.wrap || s.al || s.va);
}

/** What the grid shows. `labels` localizes booleans. */
export function cellDisplay(cell, labels = {}) {
  if (!cell) return "";
  if (cell.f) return cell.text || `=${cell.f}`;
  if (cell.text != null && cell.text !== "") return cell.text;
  if (cell.v == null) return "";
  if (cell.t === "b") return cell.v ? labels.true ?? "TRUE" : labels.false ?? "FALSE";
  return String(cell.v);
}

/** What the formula bar shows when the cell is edited. */
export function cellInputValue(cell) {
  if (!cell) return "";
  if (cell.f) return `=${cell.f}`;
  if (cell.v == null) return "";
  if (cell.t === "n") return String(cell.v);
  if (cell.t === "b") return cell.v ? "TRUE" : "FALSE";
  return String(cell.v);
}

export function cellIsNumeric(cell) {
  return Boolean(cell) && cell.t === "n" && Number.isFinite(Number(cell.v));
}

/**
 * Merged-range map: cell key -> group description.
 * The grid paints the master cell across the range and refuses edits on tails.
 */
export function buildMergeMap(sheet) {
  const map = new Map();
  for (const ref of sheet.merges ?? []) {
    let range;
    try {
      range = a1ToRange(ref);
    } catch {
      continue;
    }
    const anchorKey = cellKey(range.r0, range.c0);
    for (let r = range.r0; r <= range.r1; r += 1) {
      for (let c = range.c0; c <= range.c1; c += 1) {
        map.set(cellKey(r, c), { ...range, ref, anchorKey, master: cellKey(r, c) === anchorKey });
      }
    }
  }
  return map;
}

export function mergeRefFor(sheet, r, c) {
  const hit = buildMergeMap(sheet).get(cellKey(r, c));
  return hit ? hit.ref : null;
}

export function columnWidth(sheet, c) {
  return sheet.colWidths?.[String(c)] ?? DEFAULT_COL_WIDTH;
}

export function rowHeight(sheet, r) {
  return sheet.rowHeights?.[String(r)] ?? DEFAULT_ROW_HEIGHT;
}

/** Selection stats for the status bar. */
export function selectionStats(sheet, range, labels = {}) {
  let filled = 0;
  let numeric = 0;
  let sum = 0;
  let min = Infinity;
  let max = -Infinity;
  for (let r = range.r0; r <= range.r1; r += 1) {
    for (let c = range.c0; c <= range.c1; c += 1) {
      const cell = getCell(sheet, r, c);
      if (!cell || cell.v == null || cell.v === "") continue;
      filled += 1;
      if (cellIsNumeric(cell)) {
        const value = Number(cell.v);
        numeric += 1;
        sum += value;
        if (value < min) min = value;
        if (value > max) max = value;
      }
    }
  }
  return {
    cells: (range.r1 - range.r0 + 1) * (range.c1 - range.c0 + 1),
    filled,
    numeric,
    sum,
    min: numeric ? min : null,
    max: numeric ? max : null,
    avg: numeric ? sum / numeric : null,
    labels,
  };
}

/** TSV for the clipboard: formulas keep the leading "=" so Excel accepts them. */
export function rangeToTsv(sheet, range) {
  const lines = [];
  for (let r = range.r0; r <= range.r1; r += 1) {
    const cells = [];
    for (let c = range.c0; c <= range.c1; c += 1) {
      cells.push(rangeCellText(sheet, r, c));
    }
    lines.push(cells.join("\t"));
  }
  return lines.join("\n");
}

function rangeCellText(sheet, r, c) {
  const cell = getCell(sheet, r, c);
  if (!cell) return "";
  if (cell.f) return `=${cell.f}`;
  if (cell.t === "n") {
    const value = Number(cell.v);
    return Number.isFinite(value) ? String(value) : "";
  }
  return cellDisplay(cell);
}

/** Crude header detection for the sort dialog. */
export function guessHeaderRow(sheet) {
  const filled = (r) => {
    let count = 0;
    for (let c = 0; c < sheet.colCount; c += 1) {
      const cell = getCell(sheet, r, c);
      if (cell && String(cellDisplay(cell)).trim() !== "") count += 1;
    }
    return count;
  };
  for (let r = 0; r < Math.min(sheet.rowCount, 10); r += 1) {
    if (filled(r) >= 2 && filled(r + 1) >= 2) return r;
  }
  return null;
}

/** Keeps sizes from growing past the last non-empty cell. */
export function trimSheet(sheet) {
  let maxRow = 0;
  let maxCol = 0;
  for (const key of Object.keys(sheet.cells)) {
    const [r, c] = key.split(":").map(Number);
    if (r > maxRow) maxRow = r;
    if (c > maxCol) maxCol = c;
  }
  sheet.rowCount = Math.max(sheet.rowCount, maxRow + 1, 1);
  sheet.colCount = Math.max(sheet.colCount, maxCol + 1, 1);
  return sheet;
}

export function rangeAddress(range) {
  return rangeToA1(range);
}

export function describeSheet(sheet) {
  let filled = 0;
  for (const key of Object.keys(sheet.cells)) {
    if (!isEmptyCell(sheet.cells[key])) filled += 1;
  }
  return { name: sheet.name, rowCount: sheet.rowCount, colCount: sheet.colCount, filled };
}
