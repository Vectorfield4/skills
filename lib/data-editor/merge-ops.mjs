// Shifting merged ranges on insert/delete. Pure function: refs in, refs out.

import { a1ToRange, rangeToA1 } from "./cellref.mjs";

/**
 * @param {string[]} merges
 * @param {{axis: "row"|"col", at: number, count: number, delta: 1|-1}} change
 */
export function shiftMerges(merges, change) {
  const { axis, at, count, delta } = change;
  const key0 = axis === "row" ? "r0" : "c0";
  const key1 = axis === "row" ? "r1" : "c1";
  const out = [];

  for (const ref of merges) {
    let range;
    try {
      range = a1ToRange(ref);
    } catch {
      continue;
    }
    let start = range[key0];
    let end = range[key1];

    if (delta > 0) {
      if (start >= at) {
        start += count;
        end += count;
      } else if (end >= at) {
        end += count;
      }
    } else {
      const removeEnd = at + count - 1;
      if (start > removeEnd) {
        start -= count;
        end -= count;
      } else if (end >= at) {
        end -= count;
        if (end < start) continue;
      }
    }

    out.push(rangeToA1({
      r0: axis === "row" ? start : range.r0,
      c0: axis === "col" ? start : range.c0,
      r1: axis === "row" ? end : range.r1,
      c1: axis === "col" ? end : range.c1,
    }));
  }
  return out;
}

/** Merges that intersect the range. */
export function mergesInRange(merges, range) {
  const out = [];
  for (const ref of merges) {
    let m;
    try {
      m = a1ToRange(ref);
    } catch {
      continue;
    }
    const intersects = m.r0 <= range.r1 && m.r1 >= range.r0 && m.c0 <= range.c1 && m.c1 >= range.c0;
    if (intersects) out.push(ref);
  }
  return out;
}
