// The site's tokenizer follows the real encoder's output: root tables,
// bare and quoted id headers, quoted text and nested JSON cells.
import { describe, expect, it } from 'vitest';
import { encode, highlight, jsonKeyTally, namedCell, tables, tersetKeyTally, tokenize } from './format.ts';
import type { JsonRoot } from './format.ts';

const classes = (text: string, kind: string): string[][] =>
  tokenize(text)
    .filter((line) => line.kind === kind)
    .map((line) => line.tokens.filter((token) => token.cls !== 'tb').map((token) => token.cls));

describe('tokenize', () => {
  it('gives the input back when the tokens are joined', () => {
    const text = encode({ team: 'core', users: [{ id: 'u1', name: '42', tags: ['x'] }, { id: 'u2', name: 'Bo' }] });
    expect(tokenize(text).map((line) => line.tokens.map((token) => token.text).join('')).join('\n')).toBe(text);
  });

  it('reads a root array table after its count line', () => {
    const rows = [{ id: 'a1', n: 1 }, { id: 'a2', n: 2 }, { id: 'a3', n: 3 }];
    const text = encode(rows);
    expect(tokenize(text)[0]?.kind).toBe('list');
    expect(tokenize(text)[1]?.kind).toBe('header');
    expect(tables(text)).toEqual([{ key: '', fields: ['id', 'n'], named: false, rows: [['a1', '1'], ['a2', '2'], ['a3', '3']] }]);
    expect(classes(text, 'row')[0]).toEqual(['id', 'nu']);
  });

  it('reads path entries with quoted segments and nested tables', () => {
    const rows = Array.from({ length: 32 }, () => ({ x: 1, y: 2 }));
    const text = encode({ 'a/b': { n: 1, rows } }, { format: '1.5' });
    expect(text).toBe('"a/b"/n: 1\n"a/b"/rows[32]:\nx\ty' + '\n1\t2'.repeat(rows.length));
    expect(tokenize(text).map(line => line.kind)).toEqual(['entry', 'list', 'header', ...rows.map(() => 'row')]);
    expect(tables(text)[0]?.key).toBe('"a/b"/rows');
    expect(Object.fromEntries(tersetKeyTally(text))).toEqual({ 'a/b': 2, n: 1, rows: 1, x: 1, y: 1 });
  });

  it('reads keyed entry keys as text and excludes the marker from key tallies', () => {
    const value = { people: { '007': { '@key': 'one', address: { city: 'Paris' } }, '[key]': { '@key': 'two', address: { city: 'Rome' } } } };
    const text = encode(value, { format: '1.6' });
    expect(tokenize(text).map(line => line.tokens.map(token => token.text).join('')).join('\n')).toBe(text);
    expect(tables(text)).toEqual([{ key: 'people', fields: ['@key', '"@key"', 'address.city'], named: false, rows: [['007', 'one', 'Paris'], ['[key]', 'two', 'Rome']] }]);
    expect(classes(text, 'row')).toEqual([['id', 'st', 'st'], ['id', 'st', 'st']]);
    expect(Object.fromEntries(tersetKeyTally(text))).toEqual({ people: 1, '@key': 1, address: 1, city: 1, '007': 1, '[key]': 1 });
  });

  it('resets table state after the declared row count', () => {
    const text = encode({ rows: [{ name: 'Ada' }, { name: 'Lin' }], after: true });
    expect(tokenize(text).map(line => line.kind)).toEqual(['list', 'header', 'row', 'row', 'entry']);
  });

  it('colors a quoted "id" column as typed cells, not ids', () => {
    const text = encode({ rows: [{ id: 1, v: 'a' }, { id: 2, v: 'b' }, { id: 3, v: 'c' }] });
    expect(tables(text)[0]?.fields[0]).toBe('"id"');
    expect(classes(text, 'row')[0]).toEqual(['nu', 'st']);
  });

  const UNEVEN_USERS: JsonRoot = { users: [{ id: 'u1', name: '42', tags: ['x'] }, { id: 'u2', name: 'Bo' }, { id: 'u3', name: 'Cy' }] };

  it('marks quoted text, nested JSON and named cells', () => {
    const text = encode(UNEVEN_USERS, { format: '1.2' });
    expect(tables(text)).toEqual([{ key: 'users', fields: ['id', 'name'], named: true, rows: [['u1', '"42"', 'tags=["x"]'], ['u2', 'Bo'], ['u3', 'Cy']] }]);
    expect(classes(text, 'header')).toEqual([['fd', 'fd', 'p']]);
    expect(classes(text, 'row')).toEqual([['id', 'qt', 'fd', 'p', 'json'], ['id', 'st'], ['id', 'st']]);
    const html = highlight(text, { marks: ['qt', 'js', 'nm'] });
    expect(html).toContain('<span class="mk qt" data-n="6"><span class="qt">&quot;42&quot;</span></span>');
    expect(html).toContain('<span class="mk nm" data-n="5"><span class="fd">tags</span></span>');
    expect(html).toContain('class="mk js"');
    expect(html).not.toContain('class="mk id"');
  });

  it('reads empty cells in format 1.0 and 1.3 text', () => {
    for (const format of ['1.0', '1.3'] as const) {
      const text = encode(UNEVEN_USERS, { format });
      expect(tables(text)[0]?.named).toBe(false);
      expect(classes(text, 'row')).toEqual([['id', 'qt', 'json'], ['id', 'st', 'ab'], ['id', 'st', 'ab']]);
    }
  });

  it('reads a named break and highlights only matching labels in positional rows', () => {
    const text = 'schedule[3]:\ntime\troom\tindex\tnote\tname=value\n9\tOak\tindex=1\tindex=9\nindex=2\n12\tPine\tindex=3\tSkies';
    expect(tokenize(text).map((line) => [line.kind, line.positional])).toEqual([
      ['list', 0], ['header', 4], ['row', 4], ['row', 0], ['row', 4],
    ]);
    expect(classes(text, 'row')).toEqual([
      ['nu', 'st', 'fd', 'p', 'nu', 'st'], ['fd', 'p', 'nu'], ['nu', 'st', 'fd', 'p', 'nu', 'st'],
    ]);
    expect(tersetKeyTally(text).get('index')).toBe(4);
    expect(tokenize(text).map((line) => line.tokens.map((token) => token.text).join('')).join('\n')).toBe(text);
  });

  it('reads breaks after the header shrinks to two columns and counts dotted labels', () => {
    const text = '[5]\nref\tscore.value\tname=value\na\tscore.value=1\npause=1\nscore={"value":2}\nresume=2\nb\tscore.value=3';
    expect(tokenize(text).map((line) => line.positional)).toEqual([0, 2, 2, 0, 0, 0, 2]);
    expect(classes(text, 'row')[0]).toEqual(['st', 'fd', 'p', 'nu']);
    expect(Object.fromEntries(tersetKeyTally(text))).toEqual({ ref: 1, score: 4, value: 4, pause: 1, resume: 1 });
  });

  it('reads quoted names, a header of only name=value and empty records', () => {
    const text = encode([{ 'a b': 'some text' }, {}, { c: 'more text here' }, { 'a b': 'again text' }], { format: '1.2' });
    expect(text).toBe('[4]\nname=value\n"a b"=some text\n\nc=more text here\n"a b"=again text');
    expect(tokenize(text).map((line) => line.kind)).toEqual(['list', 'header', 'row', 'row', 'row', 'row']);
    expect(tables(text)).toEqual([{ key: '', fields: [], named: true, rows: [['"a b"=some text'], [], ['c=more text here'], ['"a b"=again text']] }]);
    expect(classes(text, 'row')[0]).toEqual(['fd', 'p', 'st']);
    expect(namedCell('"a b"=1')).toEqual({ name: 'a b', value: '1' });
    expect(namedCell('a.b=1')).toBeNull();
    expect(Object.fromEntries(tersetKeyTally(text))).toEqual({ 'a b': 2, c: 1 });
  });

  it('tallies named cell names once per row that writes them', () => {
    const text = encode(UNEVEN_USERS, { format: '1.2' });
    expect(Object.fromEntries(tersetKeyTally(text))).toEqual({ users: 1, id: 1, name: 1, tags: 1 });
  });

  it('tallies keys in inline cells, including spaces, and ignores colons in quoted values', () => {
    const text = 'order: {ship to:{city:Osaka},"unit:number":"desk: east",items:[{sku:C-310},{sku:A-100}]}';
    expect(Object.fromEntries(tersetKeyTally(text))).toEqual({ order: 1, 'ship to': 1, city: 1, 'unit:number': 1, items: 1, sku: 2 });
  });

  it('tallies keys the same way for JSON and for Terset', () => {
    const value: JsonRoot = [{ id: 1, 'a b': { k: 1 } }, { id: 2, 'a b': { k: 2 } }, { id: 3, 'a b': { k: 3 } }];
    const terset = tersetKeyTally(encode(value));
    expect(Object.fromEntries(terset)).toEqual({ id: 1, 'a b': 1, k: 3 });
    expect(Object.fromEntries(jsonKeyTally(value))).toEqual({ id: 3, 'a b': 3, k: 3 });
    expect(Object.fromEntries(tersetKeyTally(encode([1, { x: 2 }])))).toEqual({ x: 1 });
  });
});

describe('highlight with align', () => {
  const UNESCAPE: Readonly<Record<string, string>> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"' };
  /** The text a reader selects: the markup without its tags. */
  const textOf = (html: string): string => html.replace(/<[^>]*>/gu, '').replace(/&(?:amp|lt|gt|quot);/gu, (entity) => UNESCAPE[entity] ?? entity);
  /** The --w of every aligned cell on each line, in order. */
  const widthsOf = (html: string): string[][] => html.split('\n').map((line) => [...line.matchAll(/class="tc" style="--w:(\d+)"/gu)].map((match) => match[1] ?? ''));
  const value: JsonRoot = { users: [{ id: 'u1', name: 'Ada', role: 'admin' }, { id: 'u2', name: 'Ben' }, { id: 'u3', name: 'Chen', role: 'ops', team: 'core' }] };
  const text = encode(value);

  it('keeps the exact text, tabs included, so a selection copies it unchanged', () => {
    const html = highlight(text, { align: true });
    expect(text).toContain('\t');
    expect(textOf(html)).toBe(text);
  });

  it('boxes every column of a named table, so the named cells start in one place', () => {
    const named = encode(value, { format: '1.2' });
    // users[3]: / id name name=value / u1 Ada role=admin / u2 Ben / u3 Chen role=ops team=core
    expect(named).toBe('users[3]:\nid\tname\tname=value\nu1\tAda\trole=admin\nu2\tBen\nu3\tChen\trole=ops\tteam=core');
    expect(widthsOf(highlight(named, { align: true }))).toEqual([[], ['2', '4'], ['2', '4'], ['2', '4'], ['2', '4']]);
  });

  it('gives every cell but the last its column width in format 1.0 text', () => {
    // users[3]: / id name role team / u1 Ada admin (empty) / u2 Ben (empty) (empty) / u3 Chen ops core
    const old = encode(value, { format: '1.0' });
    expect(textOf(highlight(old, { align: true }))).toBe(old);
    expect(widthsOf(highlight(old, { align: true }))).toEqual([[], ['2', '4', '5'], ['2', '4', '5'], ['2', '4', '5'], ['2', '4', '5']]);
  });

  it('measures each table on its own and leaves other lines alone', () => {
    const two = encode({ a: [{ id: 'x', v: 'long value' }, { id: 'y', v: 'b' }, { id: 'z', v: 'c' }], note: 'hi', b: [{ id: 'longer id', w: 1 }, { id: 'q', w: 2 }, { id: 'r', w: 3 }] });
    const widths = widthsOf(highlight(two, { align: true })).filter((line) => line.length > 0);
    expect(widths).toEqual([['2'], ['2'], ['2'], ['2'], ['9'], ['9'], ['9'], ['9']]);
  });

  it('changes nothing without the option', () => {
    expect(highlight(text)).not.toContain('class="tc"');
  });
});
