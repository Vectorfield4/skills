# XLSX and CSV I/O

`exceljs` is the only file-format dependency. It lives on the server, behind
`src/server/cells.mjs` and `src/server/workbook.mjs`.

## Cell mapping

| exceljs value | Model | Notes |
| --- | --- | --- |
| number | `t: "n"`, `v: number` | display by `numFmt` |
| string | `t: "s"`, `v: string` | |
| boolean | `t: "b"`, `v: boolean` | display localized |
| `Date` | `t: "d"`, `v: ISO` | `exceljs` gives a Date, not a serial |
| `{ formula, result }` | `t: "f"`, `f`, `v`/`text` from result | result may be a Date |
| `{ sharedFormula, result }` | same | the shared body is kept as `f` |
| `{ richText }` | `t: "s"` | parts are joined; rich formatting is not edited |
| `{ error }` | `t: "e"` | `#N/A`, `#VALUE!` |
| `{ text, hyperlink }` | `t: "s"` | link display text; the URL is kept on save |
| empty with style | `v: null`, `style` | survives for fills and formats |
| empty without style | omitted | sparse model |

Style mapping:

| exceljs | Model | Conversion |
| --- | --- | --- |
| `font.bold/italic/underline` | `b/i/u` | booleans |
| `font.color.argb` | `fg` | last six hex digits, lowercased |
| `fill` solid `fgColor.argb` | `bg` | same |
| `alignment.horizontal/vertical` | `al`/`va` | passed through |
| `alignment.wrapText` | `wrap` | boolean |
| `cell.numFmt` | `nf` | passed through |

Alpha is ignored on read (`00FFFFFF` is common in generated files) and written
back as `FF...`. Theme colors (`theme: 1`) do not carry an argb value; they fall
back to `null` and the default color. Document that as a fidelity limit.

## Dates and formats

`exceljs` returns `Date` objects, so the editor paints dates itself:
`formatDate(date, numFmt, { locale })` supports `dd.mm.yyyy`, `yyyy-mm-dd`,
`d mmmm yyyy` (localized month names), `hh:mm`, `hh:mm:ss` and `AM/PM`.

Numbers are formatted by `formatNumber`:
`#,##0`, `#,##0.00`, `0.00`, `0%`, `0.00%`, scientific notation, literal
prefix/suffix. Grouping follows the locale (`1 234 567` in `ru`, `1,234,567` in
`en`). Decimals stay `.` so copied values round-trip through `parseInput`.

`parseInput(raw, numFmt)` decides the cell type: empty, formula (`=`), number
(comma or dot decimals, thousands gaps ignored), boolean (`TRUE`/`FALSE`,
`ИСТИНА`/`ЛОЖЬ`), date when the target format is a date, text otherwise. A
leading apostrophe forces text, as in Excel.

## Structure operations

`insertRows`, `deleteRows`, `insertCols`, `deleteCols` follow the same routine:

1. Read `ws.model.merges` and unmerge every range.
2. Splice rows or columns.
3. Shift each merged range with `shiftMerges(merges, change)` and remerge.

`shiftMerges` rules:

- Insert above a range moves both ends; insert inside extends the end.
- Delete above moves both ends up; delete overlapping shrinks the range and
  drops it when it collapses.

Merged tails are never stored in the model and never edited; the grid paints the
master across the range.

## Save

```js
const buffer = await workbook.xlsx.writeBuffer();
await fs.writeFile(temp, buffer);
await fs.copyFile(target, `${target}.bak`);   // when backup is on
await fs.rename(temp, target);                 // atomic replace
```

- The temp file sits next to the target, so the rename stays on one volume.
- A failed write leaves the original intact and removes the temp file.
- The backup is overwritten on each save; keep one previous version only.
- `csv` targets export the first sheet with a UTF-8 BOM, comma delimiter.
- `xlsm` is accepted on open but macros are not preserved; `exceljs` does not
  carry `vbaProject.bin`. Save as `.xlsx` and say so in the handover.

Not preserved by this pipeline: charts, pivot tables, images, conditional
formatting rules, data validation lists, comments, external links. Cells,
values, formulas, styles, merges, widths and heights are preserved.

`exceljs` does not calculate formulas. A formula typed in the editor is saved
correctly but its cached result is empty until Excel or LibreOffice opens the
file and recalculates; the grid shows an empty cell, not a wrong number.

## CSV

- Writing follows RFC 4180: quotes when the value contains the delimiter, a
  quote, CR or LF; CRLF line endings; optional BOM.
- Reading tolerates unclosed quotes, `,` `;` or tab delimiters (auto-detected),
  BOM and mixed line endings; trailing empty rows are dropped.
- Import creates a new sheet; numbers are coerced only when the whole field is
  numeric, so `007` stays text.
- CSV has no types, styles or merges. Exporting an `.xlsx` sheet to CSV is a
  lossy path and is documented as such.

## Verification

Reopen what you saved instead of trusting the writer:

```js
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(file);
const ws = wb.worksheets[0];
ws.getCell("A1").value;          // the edit
ws.model.merges;                  // merge survived
ws.getCell("A1").font.bold;       // style survived
```

`test/workbook.test.mjs` does exactly this for values, undo, merges and styles.
