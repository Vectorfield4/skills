// A1 addressing for the data editor: A1 <-> {r, c}. Model indices are 0-based.
// Pure module: no Node APIs, so the server and the browser load the same file.

const A = "A".charCodeAt(0);

/** 0 -> "A", 25 -> "Z", 26 -> "AA" */
export function colToName(index) {
  if (!Number.isInteger(index) || index < 0) throw new RangeError(`bad column index: ${index}`);
  let n = index + 1;
  let out = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(A + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

/** "A" -> 0, "AA" -> 26 */
export function nameToCol(name) {
  const text = String(name).trim().toUpperCase();
  if (!/^[A-Z]+$/.test(text)) throw new RangeError(`bad column name: ${name}`);
  let out = 0;
  for (let i = 0; i < text.length; i += 1) {
    out = out * 26 + (text.charCodeAt(i) - A + 1);
  }
  return out - 1;
}

/** (0, 0) -> "A1" */
export function rcToA1(r, c) {
  return `${colToName(c)}${r + 1}`;
}

/** "A1" -> { r: 0, c: 0 }. Absolute markers ($A$1) are accepted. */
export function a1ToRc(ref) {
  const m = /^\$?([A-Za-z]+)\$?(\d+)$/.exec(String(ref).trim());
  if (!m) throw new RangeError(`bad cell address: ${ref}`);
  const row = Number(m[2]) - 1;
  if (row < 0) throw new RangeError(`bad row number: ${ref}`);
  return { r: row, c: nameToCol(m[1]) };
}

/** "A1:C3" -> { r0, c0, r1, c1 }. A single cell gives a one-cell range. */
export function a1ToRange(ref) {
  const parts = String(ref).split(":");
  if (parts.length > 2 || parts.length === 0) throw new RangeError(`bad range: ${ref}`);
  const start = a1ToRc(parts[0]);
  const end = parts.length === 2 ? a1ToRc(parts[1]) : start;
  return normalizeRange(start.r, start.c, end.r, end.c);
}

export function rangeToA1(range) {
  const r = normalizeRange(range.r0, range.c0, range.r1, range.c1);
  const first = rcToA1(r.r0, r.c0);
  const last = rcToA1(r.r1, r.c1);
  return first === last ? first : `${first}:${last}`;
}

export function normalizeRange(r0, c0, r1, c1) {
  return {
    r0: Math.min(r0, r1),
    c0: Math.min(c0, c1),
    r1: Math.max(r0, r1),
    c1: Math.max(c0, c1),
  };
}

export function inRange(range, r, c) {
  return r >= range.r0 && r <= range.r1 && c >= range.c0 && c <= range.c1;
}

export function cellKey(r, c) {
  return `${r}:${c}`;
}

/** Rough pixel width of a text run, for column auto-fit. */
export function estimateTextWidth(text, fontSize = 11) {
  const chars = String(text ?? "");
  let units = 0;
  for (const ch of chars) {
    if (/[A-Za-z0-9 .,:;'"!|/\\()[\]{}\-_+=*&^%$#@~`]/.test(ch)) units += 0.58;
    else if (/[а-яё]/i.test(ch)) units += 0.62;
    else units += 0.9;
  }
  return Math.ceil(units * fontSize) + 10;
}
