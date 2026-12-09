// The two layers of the hero animation, built from one input: its compact JSON and the
// Terset text encode writes for it. Each value, and the first use of each field name,
// carries an id on both sides (data-m in the JSON, data-t in Terset), so the page can fly
// it from its place in the JSON to its cell in the table. Field names the JSON repeats
// are marked instead: they are what Terset drops. Each layer's text is exactly its
// source text; the layout and the ids come from tags only.
import { tokenize } from '../../lib/format.ts';
import type { FormatLine, JsonValue, Token } from '../../lib/format.ts';
import { hlJson, jsonTokens, span } from '../../lib/highlight.ts';
import { esc } from '../../lib/text.ts';

const join = (path: string, part: string): string => (path === '' ? part : `${path}.${part}`);

/** A token as its HTML, tagged with the id it flies from when it has one. */
const tagged = (cls: string, text: string, id: string, row: number): string => `<span class="${cls}" data-t="${esc(id)}" data-r="${String(row)}">${esc(text)}</span>`;

/** Text that is only in the Terset layer, so it fades in rather than flies. */
const fresh = (html: string): string => `<span class="hm-new">${html}</span>`;

export interface MorphJson {
  readonly html: string;
  /** Field names written again after their first record: what one table header saves. */
  readonly repeated: number;
}

interface Frame {
  readonly kind: '{' | '[';
  readonly path: string;
  index: number;
  key: string;
}

/**
 * Compact JSON with flight ids. Root keys and the first use of each field name in a root
 * list fly; later uses of a field name are marked as repeated. Each record of a list sits
 * on its own line and a line may wrap after any comma, never inside a name or value.
 */
export function morphJson(text: string): MorphJson {
  const tokens = jsonTokens(text);
  const stack: Frame[] = [];
  /** Fields already named once, by the path of their list. */
  const named = new Set<string>();
  /** The depth at which the current record span opened, or -1 outside a record. */
  let recordDepth = -1;
  let repeated = 0;
  let html = '';
  /** A JSON string with its quotes kept outside the span, so the bare text lands on its cell. */
  const quoted = (token: string, attrs: string): string => (token.includes('\\') ? esc(token) : `"<span ${attrs}>${esc(token.slice(1, -1))}</span>"`);
  tokens.forEach((token, i) => {
    const top = stack.at(-1);
    if (token === '{' && recordDepth === -1 && top?.kind === '[') {
      recordDepth = stack.length;
      html += '<span class="jrec">';
    }
    const valuePath = top === undefined ? '' : join(top.path, top.kind === '[' ? String(top.index) : top.key);
    if (token === '{' || token === '[') {
      stack.push({ kind: token, path: valuePath, index: 0, key: '' });
      html += esc(token);
    } else if (token === '}' || token === ']') {
      stack.pop();
      html += esc(token);
    } else if (top?.kind === '{' && token.startsWith('"') && tokens[i + 1] === ':') {
      top.key = token.slice(1, -1);
      const path = join(top.path, top.key);
      const list = stack.at(-2);
      const inRecord = stack.length === 3 && list?.kind === '[';
      const first = !inRecord || !named.has(join(list.path, top.key));
      if (inRecord) named.add(join(list.path, top.key));
      if (first && (stack.length === 1 || inRecord)) html += `<span class="jk">${quoted(token, `data-m="${esc(`k:${path}`)}"`)}</span>`;
      else if (inRecord) {
        repeated++;
        html += `<mark class="rep">${esc(token)}</mark>`;
      } else html += `<span class="jk">${esc(token)}</span>`;
    } else if (token === ',' || token === ':') {
      if (token === ',' && top?.kind === '[') top.index++;
      html += token;
    } else {
      const attrs = `data-m="${esc(`v:${valuePath}`)}"`;
      html += token.startsWith('"') ? quoted(token, attrs) : `<span ${attrs}>${esc(token)}</span>`;
    }
    if (recordDepth !== -1 && stack.length === recordDepth && tokens[i + 1] !== ',') {
      html += '</span>';
      recordDepth = -1;
    } else if (token === ',') html += '<wbr>';
  });
  return { html, repeated };
}

const GRAPHEMES = new Intl.Segmenter('en', { granularity: 'grapheme' });
/** A cell's width in characters. An empty cell's box is two characters wide. */
const cellWidth = (cell: string): number => (cell === '' ? 2 : Array.from(GRAPHEMES.segment(cell)).length);

const ABSENT = '<span class="ab hm-new" title="Empty cell: the field is absent"></span>';

/** The record index where each field of a root list is first named. */
function firstRecords(input: JsonValue, list: string): ReadonlyMap<string, number> {
  const out = new Map<string, number>();
  const records = typeof input === 'object' && input !== null && !Array.isArray(input) ? input[list] : undefined;
  if (!Array.isArray(records)) return out;
  records.forEach((record, index) => {
    if (typeof record !== 'object' || record === null || Array.isArray(record)) return;
    for (const field of Object.keys(record)) if (!out.has(field)) out.set(field, index);
  });
  return out;
}

/** The line's cells, each as HTML: a field or value flies from its id, anything else fades in. */
function cellHtml(line: FormatLine, id: (column: number) => string | undefined, row: number): string[] {
  const cells: string[] = [];
  let cell = '';
  for (const token of line.tokens) {
    if (token.cls === 'tb') {
      cells.push(cell);
      cell = '';
    } else if (token.cls === 'ab') cell += ABSENT;
    else if (token.cls === 'json') cell += fresh(hlJson(token.text));
    else {
      const target = id(cells.length);
      cell += target === undefined ? fresh(span(token.cls, token.text)) : tagged(token.cls, token.text, target, row);
    }
  }
  cells.push(cell);
  return cells;
}

/** One line of a root entry or list: the key flies, and so does an entry's value. */
function rootLine(line: FormatLine): string {
  const key = line.key ?? '';
  const html = (token: Token): string => {
    if (token.cls === 'sp') return token.text;
    if (token.cls === 'rk') return tagged('rk', token.text, `k:${key}`, 0);
    if (line.kind === 'entry' && token.cls !== 'p') return tagged(token.cls, token.text, `v:${key}`, 0);
    return fresh(span(token.cls, token.text));
  };
  return line.tokens.map(html).join('');
}

/**
 * Terset text with flight targets, its table columns lined up under the header. Every
 * cell but a row's last sits in a box as wide as its column, and the real tab stays
 * between cells, so a selection still copies the exact Terset text.
 */
export function morphTerset(text: string, input: JsonValue): string {
  const lines = tokenize(text);
  const widths = new Map<number, number[]>();
  let current: number[] = [];
  for (const [index, line] of lines.entries()) {
    if (line.kind === 'header') current = [];
    if (line.kind !== 'header' && line.kind !== 'row') continue;
    for (const [column, cell] of line.cells.entries()) current[column] = Math.max(current[column] ?? 0, cellWidth(cell));
    widths.set(index, current);
  }
  let list = '';
  let fields: readonly string[] = [];
  let firsts: ReadonlyMap<string, number> = new Map();
  let row = 0;
  return lines
    .map((line, index) => {
      if (line.kind === 'entry' || line.kind === 'list') {
        if (line.kind === 'list') list = line.key ?? '';
        return rootLine(line);
      }
      if (line.kind !== 'header' && line.kind !== 'row') return fresh(esc(line.raw));
      if (line.kind === 'header') {
        fields = line.cells;
        firsts = firstRecords(input, list);
        row = 0;
      }
      const at = row;
      const id = (column: number): string | undefined => {
        const field = fields[column];
        if (field === undefined || list === '') return undefined;
        if (line.kind === 'row') return `v:${list}.${String(at)}.${field}`;
        const first = firsts.get(field);
        return first === undefined ? undefined : `k:${list}.${String(first)}.${field}`;
      };
      const cells = cellHtml(line, id, line.kind === 'row' ? at + 1 : 0);
      if (line.kind === 'row') row++;
      const layout = widths.get(index) ?? [];
      return cells.map((cell, column) => (column < cells.length - 1 ? `<span class="tc" style="--w:${String(layout[column] ?? 0)}">${cell}</span>` : cell)).join('<span class="tb">\t</span>');
    })
    .join('\n');
}
