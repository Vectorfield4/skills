# Workbook model

The JSON the server returns and the browser renders. It is stable across
projects and is the contract tests assert on.

## Shape

```json
{
  "name": "Рынок РФ",
  "rowCount": 28,
  "colCount": 17,
  "cells": {
    "0:0": {
      "v": "Компания",
      "t": "s",
      "f": null,
      "text": "Компания",
      "style": { "b": true, "bg": "#f2f2f2", "al": "center" }
    },
    "1:1": { "v": 2018, "t": "n", "f": null, "text": "2018", "style": null }
  },
  "colWidths": { "0": 18.5, "1": 26 },
  "rowHeights": { "0": 32 },
  "merges": ["A1:Q1"]
}
```

Row and column indices are zero-based. `cells` is sparse: a missing key is an
empty unstyled cell.

## Cell fields

| Field | Type | Meaning |
| --- | --- | --- |
| `v` | string, number, boolean or null | Raw value. Dates are ISO strings. |
| `t` | `s`, `n`, `b`, `d`, `f`, `e` | string, number, boolean, date, formula, error |
| `f` | string or null | Formula body without the leading `=`. |
| `text` | string | What the grid paints. Formatting already applied. |
| `style` | object or null | Visible style only; `null` when nothing is set. |

`t: "f"` keeps both the formula and the cached result: `text` shows the result,
the formula bar shows `=f`. `t: "e"` carries the Excel error text (`#N/A`,
`#DIV/0!`) and the grid paints it in the danger color.

## Style fields

| Key | Type | CSS result |
| --- | --- | --- |
| `b` | boolean | `font-weight: 600` |
| `i` | boolean | `font-style: italic` |
| `u` | boolean | `text-decoration: underline` |
| `al` | `left`, `center`, `right` or null | cell justification |
| `va` | `top`, `middle`, `bottom` or null | kept for round-trip; the grid is single-line |
| `bg` | `#rrggbb` or null | fill |
| `fg` | `#rrggbb` or null | font color |
| `nf` | Excel format string or null | number format |
| `wrap` | boolean | `white-space: pre-wrap` |

`createStyle()` fills every key, so a consumer can read `style.b` without a
guard. `hasVisibleStyle()` decides whether an empty cell still needs to exist in
the model because it carries a fill or a border-like format.

## Invariants

1. `rowCount` covers the last non-empty row, minimum 1; same for `colCount`.
2. Merged ranges appear once in `merges` as A1 refs, and only the master cell is
   present in `cells`. Renderers must skip tails.
3. `text` is display-ready: numbers by `numFmt`, dates by pattern, booleans by
   locale, errors as text.
4. `v` stays raw for sorting, selection stats and copy. A number stays a number.
5. Dates are ISO strings in the model and become `Date` again in `exceljs`.
6. A style-only cell is legal: `v: null` with a non-null visible `style`.
7. Widths are Excel character units, heights are points; the browser converts.

## Helpers

| Function | Use |
| --- | --- |
| `getCell(sheet, r, c)` | read one cell |
| `cellDisplay(cell, labels)` | display text with localized booleans |
| `cellInputValue(cell)` | formula-bar text (`=f` for formulas) |
| `buildMergeMap(sheet)` | `"r:c"` -> range, anchor key, `master` flag |
| `selectionStats(sheet, range)` | filled/numeric/sum/min/max/avg |
| `rangeToTsv(sheet, range)` | clipboard text, formulas keep `=` |
| `trimSheet(sheet)` | recalculate bounds after bulk edits |

## Size budget

A 10k x 50 sheet with 10% fill is roughly 50k cells, which serializes to a few
megabytes. That is acceptable for open and save; the browser renders only the
viewport. If a book exceeds that, add a delta response before adding
virtualization on the server.
