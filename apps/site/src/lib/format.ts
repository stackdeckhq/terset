// The site's only door to the encoder. Pages and components import encode,
// decode, RULES and every piece of Terset syntax from here, never from the
// package. When the format changes, this file and the generated samples are
// what change. Everything below "Syntax" mirrors packages/terset/SPEC.md.
import type { JsonValue } from '@stackdeck/terset';
import { CRATE_NAME, GO_MODULE_PATH, PACKAGE_NAME, PYPI_NAME } from '../data/site.ts';
import { hlJson, NUM, span } from './highlight.ts';
import { esc } from './text.ts';

export { RULES, createLog, decode, encode, encodeWithRules, formatLogRow, readLog, readRows, rulesFor, staticRules, writePrompt } from '@stackdeck/terset';
export type { EncodeProfile, FormatVersion, JsonObject, JsonRoot, JsonValue, WriteColumn } from '@stackdeck/terset';

/** The package's import line, as the docs and the prompt step show it. */
export const IMPORT_LINE = `import { encode, decode, rulesFor } from "${PACKAGE_NAME}";`;

/** The two lines a caller writes. `data` is the root object or array. */
export const USAGE_LINES: readonly string[] = ['const text = encode(data); // the data, in the user message', 'const rules = rulesFor(text); // right before the data'];

/** The same import and two lines in Python, for the agent files. */
export const PY_IMPORT_LINE = `from ${PYPI_NAME} import encode, decode, rules_for`;
export const PY_USAGE_LINES: readonly string[] = ['text = encode(data)  # the data, in the user message', 'rules = rules_for(text)  # right before the data'];

/** The same import and two lines in Rust, for docs and agent files. */
export const RS_IMPORT_LINE = `use ${CRATE_NAME}::{decode, encode, rules_for};`;
export const RS_USAGE_LINES: readonly string[] = ['let text = encode(&data)?; // the data, in the user message', 'let rules = rules_for(&text)?; // right before the data'];

export const GO_IMPORT_LINE = `import terset "${GO_MODULE_PATH}"`;
export const GO_USAGE_LINES: readonly string[] = ['text, err := terset.Encode(data) // the data, in the user message', 'rules, err := terset.RulesFor(text) // right before the data'];

/** Where the rules go, in one line. */
export const RULES_PLACEMENT = 'Send rulesFor(text) right before the data. For a cached system prompt, use staticRules() once with the same options as encode.';

// Syntax

const ENTRY_KEY = /"(?:[^"\\]|\\.)*"|[A-Za-z_$][A-Za-z0-9_$.-]*/gu;
const FRAMED_WORD = /("(?:[^"\\]|\\.)*"|[^"{}[\],:]+)(\s*:)?/gu;
const ENTRY_SEGMENT = String.raw`(?:${ENTRY_KEY.source})`;
const ENTRY = new RegExp(String.raw`^(${ENTRY_SEGMENT}(?:/${ENTRY_SEGMENT})*)(?:\[(\d+)\]|\{(\d+)\})?:([\s\S]*)$`, 'u');
export const CELL_SEPARATOR = '\t';
/** A short name for the cell separator, for prose. */
export const CELL_SEPARATOR_NAME = 'tab';

/** `qt` is text written as a JSON string because it looks like a number, boolean or null, or needs escapes. */
export type TokenClass = 'rk' | 'fd' | 'id' | 'st' | 'qt' | 'nu' | 'nl' | 'ab' | 'p' | 'tb' | 'json' | 'sp';

export interface Token {
  readonly cls: TokenClass;
  readonly text: string;
}

export type LineKind = 'entry' | 'list' | 'header' | 'row' | 'other';

export interface FormatLine {
  readonly kind: LineKind;
  readonly raw: string;
  /** Root key for entry and list lines. */
  readonly key?: string;
  /** Raw cells for header and row lines, named cells and the header's `name=value` marker included. */
  readonly cells: readonly string[];
  /** How many of `cells` sit under a header column. Later cells are named cells or the marker. Zero for other lines. */
  readonly positional: number;
  readonly tokens: readonly Token[];
}

/** The last header cell of a table that uses `name=value` cells. */
export const NAMED_MARKER = 'name=value';
// A name is one field: a simple key without a dot, or a JSON string.
const NAMED_CELL = /^("(?:[^"\\]|\\.)*"|[A-Za-z_$][A-Za-z0-9_$-]*)=([\s\S]*)$/u;

/** A named cell's field name, unquoted, and its value cell. Null when the cell is not `name=value`. */
export function namedCell(cell: string): { readonly name: string; readonly value: string } | null {
  const match = NAMED_CELL.exec(cell);
  if (match === null) return null;
  const [, written = '', value = ''] = match;
  return { name: fieldName(written), value };
}

function cellClass(cell: string): TokenClass {
  if (cell === '') return 'ab';
  const first = cell.charAt(0);
  if (first === '"') return 'qt';
  if (first === '{' || first === '[') return 'json';
  if (cell === 'null') return 'nl';
  if (cell === 'true' || cell === 'false' || NUM.test(cell)) return 'nu';
  return 'st';
}

function joined(cells: readonly string[], tokensOf: (cell: string, index: number) => Token[]): Token[] {
  return cells.flatMap((cell, index) => (index === 0 ? tokensOf(cell, index) : [{ cls: 'tb', text: CELL_SEPARATOR }, ...tokensOf(cell, index)]));
}

function nameValueTokens(name: string, value: string): Token[] {
  return [{ cls: 'fd', text: name }, { cls: 'p', text: '=' }, { cls: cellClass(value), text: value }];
}

/** A named cell as its name, the `=` and its value. */
function namedTokens(cell: string): Token[] {
  const match = NAMED_CELL.exec(cell);
  if (match === null) return [{ cls: cellClass(cell), text: cell }];
  const [, written = '', value = ''] = match;
  return nameValueTokens(written, value);
}

function isHoistedHeader(cell: string): boolean {
  if (cell.startsWith('"')) {
    let i = 1;
    while (i < cell.length) {
      if (cell[i] === '\\') i += 2;
      else if (cell[i] === '"') { i++; break; }
      else i++;
    }
    const rest = cell.slice(i);
    return rest.startsWith('==') || rest.startsWith('+=');
  }
  const idx = cell.search(/==|\+=|~|=/u);
  if (idx < 0) return false;
  return cell.startsWith('==', idx) || cell.startsWith('+=', idx);
}

function hasHeaderMod(cell: string): boolean {
  if (cell.startsWith('"')) {
    let i = 1;
    while (i < cell.length) {
      if (cell[i] === '\\') i += 2;
      else if (cell[i] === '"') { i++; break; }
      else i++;
    }
    return i < cell.length;
  }
  return /==|\+=|~|=|\?\./u.test(cell);
}

/** Whether a line's cells fit the current table: exactly its columns, or its columns then named cells. */
function rowFits(cells: readonly string[], width: number, named: boolean, compact16: boolean): boolean {
  if (!named) return compact16 ? cells.length <= width : (width > 0 && cells.length === width);
  return cells.length >= width && cells.slice(width).every((cell) => NAMED_CELL.test(cell));
}

/** Splits Terset text into typed lines and tokens. Joining every token's text gives the input back. */
export function tokenize(text: string): FormatLine[] {
  const out: FormatLine[] = [];
  const lines = text.split('\n');
  let width = 0;
  let activeWidth = 0;
  let compact16 = false;
  let named = false;
  let keyed = false;
  let bareId = false;
  let prefixes: string[] = [];
  let remaining = 0;
  let expectHeader = false;
  for (const [index, raw] of lines.entries()) {
    const cells = raw.split(CELL_SEPARATOR);
    if (expectHeader) {
      expectHeader = false;
      named = cells.at(-1) === NAMED_MARKER;
      width = named ? cells.length - 1 : cells.length;
      const headerCols = cells.slice(0, width);
      const hoistedCount = headerCols.filter(isHoistedHeader).length;
      activeWidth = width - hoistedCount;
      compact16 = headerCols.some(hasHeaderMod);
      keyed = cells[0] === '@key';
      // Only a bare `id` header makes the first column raw string ids. A quoted "id" keeps typed cells.
      bareId = cells[0] === 'id' || keyed;
      const hasBreak = named && !keyed && activeWidth > 1 && lines.slice(index + 1, index + 1 + remaining).some((line) => {
        const parts = line.split(CELL_SEPARATOR, activeWidth);
        return parts.length < activeWidth && parts.every((part) => NAMED_CELL.test(part));
      });
      prefixes = hasBreak ? cells.slice(0, width).map((field) => field + '=') : [];
      const tokens = joined(cells, (cell, column) => [{ cls: column < width ? 'fd' : 'p', text: cell }]);
      out.push({ kind: 'header', raw, cells, positional: width, tokens });
      continue;
    }
    // A record with no columns and no named cells is an empty line.
    const rowCells = (named || compact16) && activeWidth === 0 && raw === '' ? [] : cells;
    const breakRow = named && !keyed && rowCells.length < activeWidth;
    const positional = breakRow ? 0 : activeWidth;
    if (remaining > 0 && rowFits(rowCells, positional, named, compact16)) {
      remaining--;
      const tokens = joined(rowCells, (cell, column) => {
        if (column >= positional) return namedTokens(cell);
        const prefix = prefixes[column];
        if (prefix !== undefined && cell.startsWith(prefix)) {
          return nameValueTokens(prefix.slice(0, -1), cell.slice(prefix.length));
        }
        return [{ cls: column === 0 && bareId ? 'id' : cellClass(cell), text: cell }];
      });
      out.push({ kind: 'row', raw, cells: rowCells, positional, tokens });
      continue;
    }
    width = 0;
    activeWidth = 0;
    compact16 = false;
    named = false;
    remaining = 0;
    const rootCount = index === 0 && lines.length > 1 ? /^\[(\d+)\]$/u.exec(raw) : null;
    if (rootCount !== null) {
      remaining = Number(rootCount[1]);
      expectHeader = true;
      out.push({ kind: 'list', raw, cells: [], positional: 0, tokens: [
        { cls: 'p', text: '[' }, { cls: 'nu', text: rootCount[1] ?? '' }, { cls: 'p', text: ']' },
      ] });
      continue;
    }
    const entry = ENTRY.exec(raw);
    if (entry === null) {
      out.push({ kind: 'other', raw, cells: [], positional: 0, tokens: raw === '' ? [] : [{ cls: 'json', text: raw }] });
      continue;
    }
    const [, key = '', listCount, mapCount, rest = ''] = entry;
    const head: Token[] = [{ cls: 'rk', text: key }];
    const count = listCount ?? mapCount;
    if (count !== undefined) head.push(
      { cls: 'p', text: listCount === undefined ? '{' : '[' },
      { cls: 'nu', text: count },
      { cls: 'p', text: listCount === undefined ? '}' : ']' },
    );
    head.push({ cls: 'p', text: ':' });
    if (rest === '' && count !== undefined) {
      remaining = Number(count);
      expectHeader = true;
      out.push({ kind: 'list', raw, key, cells: [], positional: 0, tokens: head });
    } else {
      const value = rest.startsWith(' ') ? rest.slice(1) : rest;
      const tokens: Token[] = rest.startsWith(' ') ? [...head, { cls: 'sp', text: ' ' }] : head;
      out.push({ kind: 'entry', raw, key, cells: [], positional: 0, tokens: [...tokens, { cls: cellClass(value), text: value }] });
    }
  }
  return out;
}

export interface Table {
  readonly key: string;
  /** The header columns, without the `name=value` marker. */
  readonly fields: readonly string[];
  /** Whether the table uses `name=value` cells. */
  readonly named: boolean;
  /** Raw row cells as written, including short rows of named cells. */
  readonly rows: readonly (readonly string[])[];
}

/** Every table in a text: its root key, its header and its raw row cells. */
export function tables(text: string): Table[] {
  const out: { key: string; fields: readonly string[]; named: boolean; rows: (readonly string[])[] }[] = [];
  let key = '';
  for (const line of tokenize(text)) {
    if (line.kind === 'list') key = line.key ?? '';
    else if (line.kind === 'header') out.push({ key, fields: line.cells.slice(0, line.positional), named: line.positional < line.cells.length, rows: [] });
    else if (line.kind === 'row') out.at(-1)?.rows.push(line.cells);
  }
  return out;
}

// Marks: the parts of the syntax the anatomy step numbers.

export type MarkId = 'rk' | 'hd' | 'id' | 'js' | 'qt' | 'nm';

export interface Mark {
  readonly id: MarkId;
  readonly n: number;
  /** A short sample of the syntax, shown beside the explanation. */
  readonly sample: string;
  readonly sampleClass: TokenClass;
  readonly about: string;
}

export const MARKS: readonly Mark[] = [
  { id: 'rk', n: 1, sample: 'orders[6]:', sampleClass: 'rk', about: 'The list name and how many records it holds. The records follow, one per row.' },
  { id: 'hd', n: 2, sample: 'id  customer  ...', sampleClass: 'fd', about: 'The header: each field name once, split by tabs.' },
  { id: 'id', n: 3, sample: 'ORD-20001', sampleClass: 'id', about: 'When the first header is a plain id, each id is text, even 1 or 007, and needs no quotes.' },
  { id: 'js', n: 4, sample: '{city:Lisbon}', sampleClass: 'json', about: 'A nested value can stay inside its cell, or its fields can split into columns such as ship.city.' },
  { id: 'nm', n: 5, sample: 'note=Gift wrap', sampleClass: 'fd', about: 'A field can follow the columns as name=value. A mostly empty row writes all its fields this way. Some columns repeat their name in each cell the same way.' },
  { id: 'qt', n: 6, sample: '"42"', sampleClass: 'qt', about: 'Text that looks like a number, true, false or null gets JSON quotes, so it stays text.' },
];

const ABSENT = '<span class="ab" title="Empty cell: the field is absent"></span>';

function tokenHtml(token: Token): string {
  if (token.cls === 'json') return hlJson(token.text);
  if (token.cls === 'ab') return ABSENT;
  if (token.cls === 'sp') return token.text;
  return span(token.cls, token.text);
}

function marked(id: MarkId, html: string): string {
  const mark = MARKS.find((item) => item.id === id);
  return mark === undefined ? html : `<span class="mk ${id}" data-n="${String(mark.n)}">${html}</span>`;
}

// In a row, an `fd` token is a named cell's name.
const TOKEN_MARK: Partial<Record<TokenClass, MarkId>> = { id: 'id', json: 'js', qt: 'qt', fd: 'nm' };

/** The width an empty cell's box takes, in characters. The box is drawn 1.6ch wide plus a margin. */
const EMPTY_CELL_CH = 2;

const GRAPHEMES = new Intl.Segmenter('en', { granularity: 'grapheme' });

/**
 * A cell's width in characters, for lining up columns in a monospace font.
 * It counts graphemes, so a wide glyph (CJK, emoji) can still push its row out a little.
 */
function cellWidth(cell: string): number {
  return cell === '' ? EMPTY_CELL_CH : Array.from(GRAPHEMES.segment(cell)).length;
}

/** How one table lines up: the widest cell of each column, and whether rows end in named cells. */
interface TableLayout {
  readonly widths: number[];
  readonly named: boolean;
}

/**
 * The layout for every header and row line, by line index: the widest cell of
 * each column across the line's whole table, header included.
 */
function columnWidths(lines: readonly FormatLine[]): ReadonlyMap<number, TableLayout> {
  const out = new Map<number, TableLayout>();
  // Every line of one table shares this layout, so all of them see the final widths.
  let layout: TableLayout = { widths: [], named: false };
  for (const [index, line] of lines.entries()) {
    if (line.kind === 'header') layout = { widths: [], named: line.positional < line.cells.length };
    else if (line.kind !== 'row') continue;
    const { widths } = layout;
    for (const [column, cell] of line.cells.slice(0, line.positional).entries()) widths[column] = Math.max(widths[column] ?? 0, cellWidth(cell));
    out.set(index, layout);
  }
  return out;
}

/**
 * Wraps each column cell in a box as wide as its column, so the cells line up
 * under their header. Without named cells the line's last cell stays bare;
 * with them every column is boxed, so named cells start in one place. The
 * real tab stays in the text between cells, so a selection still copies the
 * exact Terset text.
 */
function alignCells(line: FormatLine, html: readonly string[], layout: TableLayout): string {
  const parts: string[] = [];
  let column = 0;
  let cell = '';
  const flush = (last: boolean): void => {
    const boxed = column < line.positional && (layout.named || !last);
    parts.push(boxed ? `<span class="tc" style="--w:${String(layout.widths[column] ?? 0)}">${cell}</span>` : cell);
  };
  for (const [index, token] of line.tokens.entries()) {
    if (token.cls !== 'tb') {
      cell += html[index] ?? '';
      continue;
    }
    flush(false);
    parts.push(html[index] ?? '');
    column++;
    cell = '';
  }
  flush(true);
  return parts.join('');
}

export interface HighlightOptions {
  /** Number the first place each listed mark applies, once per text. */
  readonly marks?: readonly MarkId[];
  /** Line each table's cells up under its header, whatever their lengths. */
  readonly align?: boolean;
}

/**
 * Colors Terset text as escaped HTML, line by line. With `marks`, the first
 * place each listed mark applies is wrapped and numbered, once per text.
 * With `align`, table columns line up; the text and its tabs do not change.
 */
export function highlight(text: string, options: HighlightOptions = {}): string {
  const wanted = new Set(options.marks ?? []);
  const placed = new Set<MarkId>();
  const place = (id: MarkId | undefined, html: string): string => {
    if (id === undefined || !wanted.has(id) || placed.has(id)) return html;
    placed.add(id);
    return marked(id, html);
  };
  const lines = tokenize(text);
  const layouts = options.align === true ? columnWidths(lines) : new Map<number, TableLayout>();
  const cells = (index: number, tokens: readonly string[]): string => {
    const layout = layouts.get(index);
    const line = lines[index];
    return layout === undefined || line === undefined ? tokens.join('') : alignCells(line, tokens, layout);
  };
  return lines
    .map((line, index) => {
      if (line.kind === 'header') return place('hd', cells(index, line.tokens.map(tokenHtml)));
      const tokens = line.tokens.map((token) => {
        const html = tokenHtml(token);
        if (token.cls === 'rk') return line.kind === 'list' ? place('rk', html) : html;
        return line.kind === 'row' ? place(TOKEN_MARK[token.cls], html) : html;
      });
      return cells(index, tokens);
    })
    .join('\n');
}

/** Escaped plain text, for places that show Terset without colors. */
export function plain(text: string): string {
  return esc(text);
}

// Counting key names: how often the text writes each one.

/** A key or header cell as its name: JSON-quoted ones are unquoted. */
function fieldName(written: string): string {
  if (!written.startsWith('"')) return written;
  const name: unknown = JSON.parse(written);
  return typeof name === 'string' ? name : written;
}

function tallyValue(value: unknown, counts: Map<string, number>): void {
  if (Array.isArray(value)) {
    for (const item of value) tallyValue(item, counts);
  } else if (value !== null && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      counts.set(key, (counts.get(key) ?? 0) + 1);
      tallyValue(child, counts);
    }
  }
}

/** How many times each key name is written in a JSON value, in first-seen order. */
export function jsonKeyTally(value: JsonValue): Map<string, number> {
  const counts = new Map<string, number>();
  tallyValue(value, counts);
  return counts;
}

/** How many times each key name is written, including column labels and keys inside nested cells. */
export function tersetKeyTally(text: string): Map<string, number> {
  const counts = new Map<string, number>();
  const add = (key: string): void => {
    counts.set(key, (counts.get(key) ?? 0) + 1);
  };
  const addField = (written: string): void => {
    if (written.startsWith('"')) {
      let i = 1;
      while (i < written.length) {
        if (written[i] === '\\') i += 2;
        else if (written[i] === '"') { i++; break; }
        else i++;
      }
      add(fieldName(written.slice(0, i)));
    } else {
      const base = written.split(/==|\+=|~|=/u, 1)[0] ?? written;
      for (const part of base.split('.')) add(part.endsWith('?') ? part.slice(0, -1) : part);
    }
  };
  let keyed = false;
  for (const line of tokenize(text)) {
    if (line.key !== undefined) {
      for (const [segment] of line.key.matchAll(ENTRY_KEY)) add(fieldName(segment));
    }
    if (line.kind === 'header') {
      keyed = line.cells[0] === '@key';
      for (const cell of line.cells.slice(keyed ? 1 : 0, line.positional)) addField(cell);
    }
    if (line.kind === 'row' && keyed && line.cells[0] !== undefined) add(line.cells[0]);
    for (const token of line.tokens) {
      if (token.cls === 'json') {
        for (const [, word = '', colon] of token.text.matchAll(FRAMED_WORD)) {
          if (colon !== undefined) add(fieldName(word.trim()));
        }
      } else if (token.cls === 'fd' && line.kind === 'row') addField(token.text);
    }
  }
  return counts;
}
