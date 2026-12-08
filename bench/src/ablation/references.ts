import { z } from 'zod';
import { activeColumns, mapDocument } from './document.ts';
import type { PlainTable } from './document.ts';
import { cheaper, countTokens, withRules } from './tokens.ts';
import type { Wire } from './tokens.ts';

const DICT = '@dict\t';
const INDEX = '0123456789abcdefghijklmnopqrstuvwxyz';
const SEGMENT = /[\p{L}\p{N}_]+(?:[-./:@][\p{L}\p{N}_]+)*/gu;
const COMPONENT = /[\p{L}\p{N}_]+/gu;
const dictionarySchema = z.array(z.string().min(1)).min(1).max(INDEX.length);
const DICT_RULES = '@dict lists shared text. ^0 through ^z substitute entries by zero-based base-36 index. ^^ means a literal ^.';

function dictionaryTerms(text: string): string[] {
  const frequencies = new Map<string, number>();
  const add = (value: string) => {
    if (value.length >= 5 && value.length <= 512 && !value.includes('^')) {
      frequencies.set(value, (frequencies.get(value) ?? 0) + 1);
    }
  };
  for (const cell of text.split(/[\n\t]/u)) {
    const found = new Set([cell]);
    for (const [segment] of cell.matchAll(SEGMENT)) {
      found.add(segment);
      const parts = Array.from(segment.matchAll(COMPONENT));
      for (const [startIndex, start] of parts.entries()) {
        for (const end of parts.slice(startIndex, startIndex + 4)) {
          found.add(segment.slice(start.index, end.index + end[0].length));
        }
      }
    }
    for (const value of found) add(value);
  }
  return Array.from(frequencies).flatMap(([term, frequency]) => {
    if (frequency < 3) return [];
    const size = countTokens(term);
    const estimate = frequency * (size - 2) - countTokens(JSON.stringify(term)) - 1;
    return estimate > 0 ? [{ term, estimate }] : [];
  }).sort((a, b) => b.estimate - a.estimate || (a.term < b.term ? -1 : 1)).map(({ term }) => term);
}

const regexLiteral = (term: string): string => term.replace(/[.*+?^$(){}|[\]\\]/gu, '\\$&');

export function encodeDictionary(base: Wire): Wire {
  const terms = dictionaryTerms(base.text);
  const sizes = new Set([1, 4, 8, 16, INDEX.length].map(size => Math.min(size, terms.length)));
  let best = base;
  for (const size of sizes) {
    if (size === 0) continue;
    const proposed = terms.slice(0, size);
    const pattern = new RegExp(proposed.toSorted((a, b) => b.length - a.length).map(regexLiteral).join('|') + '|\\^', 'gu');
    const used = new Map<string, number>();
    const body = base.text.replace(pattern, match => {
      if (match === '^') return '^^';
      const index = used.get(match) ?? used.size;
      used.set(match, index);
      return '^' + INDEX.charAt(index);
    });
    const text = DICT + JSON.stringify(Array.from(used.keys())) + '\n' + body;
    best = cheaper(best, withRules(base, text, DICT_RULES));
  }
  return best;
}

export function decodeDictionary(text: string): string {
  if (!text.startsWith(DICT)) return text;
  const newline = text.indexOf('\n');
  if (newline < 0) throw new SyntaxError('Missing dictionary body');
  const terms = dictionarySchema.parse(JSON.parse(text.slice(DICT.length, newline)) as unknown);
  return text.slice(newline + 1).replace(/\^(?:\^|[0-9a-z])?/gu, marker => {
    if (marker === '^^') return '^';
    const value = terms[INDEX.indexOf(marker.charAt(1))];
    if (value === undefined || marker.length !== 2) throw new SyntaxError('Unknown dictionary reference');
    return value;
  });
}

const REF = '\t@ref';
const REF_RULES = 'An @ref header permits ^N to repeat raw tab cell N (1-based) earlier in that row. ^^ escapes a leading ^.';

function packRow(raw: string, keyed: boolean): { text: string; changed: boolean } {
  const previous = new Map<string, number>();
  let changed = false;
  const cells = raw.split('\t').map((cell, index) => {
    if (!cell || (keyed && index === 0)) return cell;
    const source = previous.get(cell);
    if (source !== undefined) {
      const ref = `^${source + 1}`;
      if (countTokens(ref) < countTokens(cell)) {
        changed = true;
        return ref;
      }
    } else {
      previous.set(cell, index);
    }
    return cell.startsWith('^') ? '^' + cell : cell;
  });
  return { text: cells.join('\t'), changed };
}

function packReferences(table: PlainTable): PlainTable {
  if (activeColumns(table).length < 2) return table;
  const packed = table.rows.map(row => packRow(row, table.keyed));
  if (!packed.some(row => row.changed)) return table;
  return { ...table, header: table.header + REF, rows: packed.map(row => row.text) };
}

function unpackReferences(table: PlainTable): PlainTable {
  if (!table.header.endsWith(REF)) return table;
  const rows = table.rows.map(row => {
    const cells: string[] = [];
    for (const raw of row.split('\t')) {
      if (!raw.startsWith('^') || (table.keyed && cells.length === 0)) {
        cells.push(raw);
      } else if (raw.startsWith('^^')) {
        cells.push(raw.slice(1));
      } else {
        const source = /^\^([1-9]\d*)$/u.exec(raw)?.[1];
        const value = cells[Number(source) - 1];
        if (!value) throw new SyntaxError('Invalid cross-column reference');
        cells.push(value);
      }
    }
    return cells.join('\t');
  });
  return { ...table, header: table.header.slice(0, -REF.length), rows };
}

export function encodeReferences(base: Wire): Wire {
  return cheaper(base, withRules(base, mapDocument(base.text, { table: packReferences }), REF_RULES));
}

export function decodeReferences(text: string): string {
  return mapDocument(text, { table: unpackReferences });
}
