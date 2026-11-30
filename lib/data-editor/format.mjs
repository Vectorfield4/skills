// Value display: numbers by numFmt, dates by an Excel pattern.
// exceljs hands dates over as Date objects, so the format is painted here.
// Pure module: the server calls it while building a sheet model.

const GROUPED = /#,##0/;

const MONTHS = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  ru: ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"],
};

const BOOLEAN_LABELS = {
  en: { true: "TRUE", false: "FALSE" },
  ru: { true: "ИСТИНА", false: "ЛОЖЬ" },
};

export function localeLabels(locale = "en") {
  return BOOLEAN_LABELS[locale] ?? BOOLEAN_LABELS.en;
}

export function formatNumber(value, numFmt, options = {}) {
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value ?? "");
  const fmt = typeof numFmt === "string" ? numFmt.trim() : "";
  if (!fmt || /^general$/i.test(fmt)) return trimFloat(n, 10);

  if (fmt.includes("%")) {
    const decimals = countDecimals(fmt.replace("%", ""));
    return `${trimFloat(n * 100, decimals)}%`;
  }

  if (/(^|[^\\])[eE][+-]/.test(fmt)) {
    return n.toExponential(2).replace("e", "E");
  }

  const decimals = countDecimals(fmt.replace(/\[[^\]]*\]/g, "").replace(/"[^"]*"/g, ""));
  let out = n.toFixed(decimals);
  if (GROUPED.test(fmt)) out = groupThousands(out, options.locale === "ru" ? " " : ",");
  const prefix = literalPrefix(fmt);
  const suffix = literalSuffix(fmt);
  if (n < 0) out = `-${out.replace("-", "")}`;
  return `${prefix}${out}${suffix}`;
}

function countDecimals(fmt) {
  const m = /\.(0+)/.exec(fmt);
  return m ? m[1].length : 0;
}

function trimFloat(value, maxDecimals) {
  const fixed = value.toFixed(Math.min(maxDecimals, 10));
  return fixed.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
}

function groupThousands(text, separator = ",") {
  const negative = text.startsWith("-");
  const body = negative ? text.slice(1) : text;
  const [int, frac] = body.split(".");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, separator);
  return `${negative ? "-" : ""}${grouped}${frac != null ? "." + frac : ""}`;
}

function literalPrefix(fmt) {
  const m = /^("[^"]*"|[^0#?.,%@]+)/.exec(fmt);
  if (!m) return "";
  return m[1].replace(/"/g, "");
}

function literalSuffix(fmt) {
  const m = /("[^"]*"|[^0#?.,%@]+)$/.exec(fmt);
  if (!m) return "";
  return m[1].replace(/"/g, "");
}

export function formatDate(value, numFmt, options = {}) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value ?? "");
  const locale = MONTHS[options.locale] ? options.locale : "en";
  const fmt = typeof numFmt === "string" && numFmt.trim() ? numFmt.trim() : "dd.mm.yyyy";
  if (!/[dmyhs]/i.test(fmt)) return date.toISOString().slice(0, 10);

  const pad = (n, width = 2) => String(n).padStart(width, "0");
  const day = date.getDate();
  const month = date.getMonth() + 1;
  const year = date.getFullYear();
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const seconds = date.getSeconds();
  const ampm = hours < 12 ? "AM" : "PM";

  let out = "";
  let i = 0;
  const isToken = (ch) => typeof ch === "string" && (/[dmyhs]/i.test(ch) || ch === "A" || ch === "a");
  while (i < fmt.length) {
    const ch = fmt[i];
    if (ch === '"') {
      const end = fmt.indexOf('"', i + 1);
      out += fmt.slice(i + 1, end === -1 ? fmt.length : end);
      i = end === -1 ? fmt.length : end + 1;
      continue;
    }
    if (ch === "\\") {
      out += fmt[i + 1] ?? "";
      i += 2;
      continue;
    }
    if (/AM\/PM/i.test(fmt.slice(i, i + 5))) {
      out += ampm;
      i += 5;
      continue;
    }
    if (!isToken(ch)) {
      out += ch;
      i += 1;
      continue;
    }
    let run = 1;
    while (isToken(fmt[i + run]) && fmt[i + run].toLowerCase() === ch.toLowerCase()) run += 1;
    const token = ch.toLowerCase();
    const monthName = MONTHS[locale][month - 1];
    if (token === "d") out += run >= 2 ? pad(day) : String(day);
    else if (token === "m") {
      // "mm" after hh is minutes, before it is a month.
      const looksLikeMinutes = /[h:]$/.test(out) || /h{1,2}[:.]?$/.test(fmt.slice(0, i));
      if (looksLikeMinutes) out += run >= 2 ? pad(minutes) : String(minutes);
      else out += run >= 4 ? monthName : run === 3 ? monthName.slice(0, 3) : run === 2 ? pad(month) : String(month);
    } else if (token === "y") out += run <= 2 ? pad(year % 100) : String(year);
    else if (token === "h") out += run >= 2 ? pad(hours) : String(hours);
    else if (token === "s") out += run >= 2 ? pad(seconds) : String(seconds);
    i += run;
  }
  return out;
}

/** Grid text: dates by pattern, numbers by numFmt, booleans by locale. */
export function displayValue(value, numFmt, options = {}) {
  if (value == null) return "";
  if (value instanceof Date) return formatDate(value, numFmt, options);
  if (typeof value === "number") return formatNumber(value, numFmt, options);
  if (typeof value === "boolean") {
    return value ? localeLabels(options.locale).true : localeLabels(options.locale).false;
  }
  return String(value);
}

/** Parse a typed string into an Excel value: number, boolean, date, text or formula. */
export function parseInput(raw, numFmt = null) {
  const text = String(raw ?? "");
  const trimmed = text.trim();
  if (trimmed === "") return { type: "empty", value: null };
  // A leading apostrophe forces text, the way Excel does it.
  if (trimmed.startsWith("'")) return { type: "text", value: trimmed.slice(1) };
  if (trimmed.startsWith("=")) return { type: "formula", value: trimmed.slice(1) };

  const isDateFmt = typeof numFmt === "string" && /[dmyhs]/i.test(numFmt) && !/[#0]/.test(numFmt.replace(/"[^"]*"/g, ""));
  if (isDateFmt) {
    const date = parseDateLike(trimmed);
    if (date) return { type: "date", value: date };
  }

  const numeric = trimmed.replace(/[\s\u00a0]/g, "").replace(",", ".");
  if (/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(numeric)) {
    return { type: "number", value: Number(numeric) };
  }
  if (/^(true|истина)$/i.test(trimmed)) return { type: "boolean", value: true };
  if (/^(false|ложь)$/i.test(trimmed)) return { type: "boolean", value: false };
  return { type: "text", value: text };
}

export function parseDateLike(text) {
  let m = /^(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{2,4})$/.exec(text);
  if (m) {
    const year = Number(m[3].length === 2 ? `20${m[3]}` : m[3]);
    return new Date(year, Number(m[2]) - 1, Number(m[1]));
  }
  m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return null;
}
