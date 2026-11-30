# Grid UI

`public/app.mjs` is a zero-build ES module. It imports the shared core directly
from `/core/*.mjs` and never sees `exceljs`, Node APIs or a bundler.

## Virtualization

The grid renders the viewport, not the sheet.

1. On every sheet load, `computeMetrics()` builds two offset arrays:
   `colX[c]` and `rowY[r]` in pixels, plus the total width and height. Width uses
   `7.2px` per Excel character, height uses `1.34px` per point.
2. `visibleWindow()` binary-searches the offsets for the scroll position and the
   viewport edge and returns `{ firstRow, lastRow, firstCol, lastCol }`.
3. `renderGrid()` writes only cells inside that window, positioned absolutely on
   a canvas sized to the full sheet. Row and column headers render the same
   subset and follow the scroll with a translate transform.
4. A scroll event is coalesced with `requestAnimationFrame`; the DOM is rebuilt
   only when the visible window changes, otherwise only the header transforms
   move.
5. A window is expected to stay under about 3000 cells. That is what keeps a
   10k-row sheet responsive without a framework.

Merged cells: the master cell gets the full merged width and height; tails are
skipped. The overlay and the editor input use the same merged bounds.

## Selection

- `selection` is a normalized range; `anchor` is the active cell inside it.
- A cell inside a merged range resolves to the merge master: clicking a tail
  selects the merge, and typing edits the master cell across the full range.
- Arrow keys that would land on a tail skip past the merged range instead of
  sticking to it.
- Click selects, Shift+click extends, arrow keys move, Shift+arrow extends.
- `Ctrl+A` selects the used range.
- The overlay (`.selection`) and the active outline are separate absolutely
  positioned nodes, so they scroll with the canvas and never re-render per cell.

## Editing

- Double click, `Enter`, `F2` or typing a printable character opens the in-cell
  input, prefilled with `cellInputValue()` (formulas keep `=`).
- `Enter` commits and moves down; `Tab` commits and moves right; `Escape` cancels;
  blur commits.
- The browser parses the typed text with `parseInput()` from the core and sends a
  typed `setCells` item. Numbers, booleans, dates and formulas are decided once,
  in the same module the server uses for tests.
- After the patch the server returns the full sheet; the client replaces the
  model but keeps the selection and scroll position.
- The formula bar mirrors the active cell. `Enter` there starts an in-cell edit
  with the typed value, so long formulas are comfortable.

## Keyboard map

| Key | Action |
| --- | --- |
| arrows | move the active cell |
| Shift+arrows | extend the selection |
| Tab / Shift+Tab | move right / left |
| Enter | edit; while editing, commit and move down |
| F2 | edit |
| Delete / Backspace | clear the selected values |
| PageUp / PageDown | move by a viewport |
| Home / End | first / last column of the row |
| Ctrl+Home / Ctrl+End | first / last used cell |
| Ctrl+C / Ctrl+X / Ctrl+V | TSV copy, cut, paste from the active cell |
| Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z | undo / redo |
| Ctrl+B / Ctrl+I / Ctrl+U | bold, italic, underline |
| Ctrl+S | save the workbook |
| Escape | cancel editing or clear the pending selection paint |

Typing over a selection starts a new value for the active cell, as in Excel.

## Clipboard

- Copy serializes the selection with `rangeToTsv(sheet, range)`: tab between
  cells, newline between rows, formulas with `=`, dates as ISO, numbers raw.
- Paste splits on tabs and newlines, parses each field with `parseInput`, and
  sends one `setCells` op for the whole block. No per-cell request.
- A block larger than the sheet grows the sheet without a special case:
  `ws.getCell()` extends the worksheet and the rebuilt model carries the new
  bounds.
- Pasting text into the browser's own input (formula bar, in-cell editor) is not
  intercepted: the handlers check `state.editing` and the focus target.

## Rendering rules

- Display text comes from the model; the grid never formats numbers or dates.
- Numbers default to right alignment unless the cell sets `al`.
- Merged cells carry the `merged` class and paint across their range.
- Error cells carry `error` and use the danger color.
- The fill and font colors come from `style.bg` and `style.fg`; a null keeps the
  theme default.
- Wrapped cells use `white-space: pre-wrap`; row height still comes from the
  file, so Excel's own autofit is respected.
- The status bar shows the selected address, filled and numeric counts, sum and
  average when at least two numbers are selected, and the sheet size.

## Accessibility

- The scroll container is focusable and labelled as the grid.
- The formula bar has an accessible name; toolbar buttons carry titles, localized
  from the config locale.
- Contrast comes from the Excel file for user colors; the chrome uses a dark text
  on a light panel with a 4.5:1 ratio.
- Keyboard-only operation covers navigation, editing, copy/paste, undo, save.
  Pointer-only actions are limited to column resize (not implemented) and the
  color pickers.

## Known limits

- Rich text runs are flattened to one string.
- In-cell editing is single-line; wrapped content is displayed, not edited with
  line breaks.
- Column resize is not wired to `colWidths` in the UI yet; the op and endpoint
  exist and a drag handle is the next addition.
- Conditional formatting, validation lists and comments are not rendered.
- A sheet with more than a few thousand visible cells per window would need a
  smaller cell DOM; the window math already caps it in practice.
