import { rulesFor, encode as encodeTerset } from '@stackdeck/terset';
import { describe, expect, it, vi } from 'vitest';
import { main } from './cli.ts';
import { DATASETS, QUESTIONS } from './data.ts';
import { decode, encode, encodeDataset, primerFor } from './formats.ts';
import { plan } from './plan.ts';
import fakeModel from '../fixtures/fake-model.json' with { type: 'json' };
import { FORMATS, formatSchema, modelSchema, tersetFormatSchema } from './schema.ts';

it('quotes CSV headers and fields and preserves scalar values', () => {
  const data = { rows: [
    { 'a,b': 'x,y', note: 'say "hi"', count: 0, flag: false, other: null },
    { note: 'a\nb', 'a,b': 'c\rd', count: 2, flag: true, extra: 'ok' },
  ] };
  expect(encode('csv', data)).toBe('"a,b",note,count,flag,other,extra\r\n"x,y","say ""hi""",0,false,,\r\n"c\rd","a\nb",2,true,,ok');
  expect(primerFor('csv', '')).toMatch(/^CSV: .+$/u);
});

it('escapes Markdown table headers, pipes, backslashes and line breaks', () => {
  const data = { rows: [{ 'a|b': 'x\\|y\r\nz\nw\rt', note: null }] };
  expect(encode('markdown-table', data)).toBe('| a\\|b | note |\n| --- | --- |\n| x\\\\\\|y<br>z<br>w<br>t |  |');
  expect(primerFor('markdown-table', '')).toMatch(/^Markdown table: .+$/u);
});

describe.each(['csv', 'markdown-table'] as const)('%s eligibility', format => {
  it.each(DATASETS)('checks $name before encoding', dataset => {
    if (!dataset.metadata.supportsCSV || dataset.corruption && dataset.corruption.kind !== 'control') {
      expect(() => encodeDataset(format, dataset)).toThrow(`${format} requires an undamaged flat dataset: ${dataset.name}`);
    } else {
      expect(encodeDataset(format, dataset)).toBe(encode(format, dataset.data));
    }
  });

  it('rejects nested cells and multiple lists even with eligible metadata', () => {
    const metadata = { supportsCSV: true, structureClass: 'flat', tabularEligibility: 1 };
    for (const data of [{ rows: [{ child: {} }] }, { rows: [{ id: 1 }], extra: [] }]) {
      expect(() => encodeDataset(format, { data, metadata, name: 'invalid', description: '' })).toThrow(/single list of flat records/u);
    }
  });
});

it.each(['csv', 'markdown-table'] as const)('refuses lossy decoding of %s', format => {
  expect(() => decode(format, '')).toThrow(`Decoding ${format} is unsupported`);
});

describe('Terset package integration', () => {
  it.each(DATASETS)('uses the package and round trips $name before damage', dataset => {
    const text = encode('terset', dataset.data);
    expect(text).toBe(encodeTerset(dataset.data));
    expect(JSON.stringify(decode('terset', text))).toBe(JSON.stringify(dataset.data));
  });

  it('can pin 1.4 and 1.3 for break rows', () => {
    const data = {
      schedule: [
        { time: 9, room: 'Oak', index: 1, session: 'Maps' },
        { index: 2 },
        { time: 12, room: 'Pine', index: 3, session: 'Skies' },
      ],
    };
    const text = 'schedule[3]:\ntime\troom\tindex\tsession\tname=value\n9\tOak\tindex=1\tMaps\nindex=2\n12\tPine\tindex=3\tSkies';
    expect(encode('terset', data, tersetFormatSchema.parse('1.4'))).toBe(text);
    expect(primerFor('terset', text)).toContain('A row with fewer cells than the header lists all its fields as name=value.');
    expect(primerFor('terset', text)).toMatch(/A cell written as name=value under its own column belongs to that column\.$/u);
    expect(encode('terset', data, tersetFormatSchema.parse('1.3'))).toBe('schedule[3]:\ntime\troom\tindex\tsession\n9\tOak\t1\tMaps\n\t\t2\t\n12\tPine\t3\tSkies');
  });

  it('can pin formats 1.3, 1.2 and 1.1', () => {
    const data = { events: [{ event: 'deploy', status: 'ok' }, { event: 'marker' }] };
    const text = encode('terset', data, tersetFormatSchema.parse('1.3'));
    expect(text).toBe('events[2]:\nevent\tstatus\ndeploy\tok\nmarker\t');
    expect(primerFor('terset', text)).toContain('Empty cells mean absent.');
    const legacy = 'events[2]:\nevent\tname=value\ndeploy\tstatus=ok\nmarker';
    expect(encode('terset', data, tersetFormatSchema.parse('1.2'))).toBe(legacy);
    expect(encode('terset', data, tersetFormatSchema.parse('1.1'))).toBe(legacy);
  });

  it('uses the fitted package primer and keeps table formats opt-in', () => {
    expect(primerFor('terset', encodeTerset({ value: 'SAME-DATA' }))).toBe('');
    for (const dataset of DATASETS) {
      const text = encodeTerset(dataset.data);
      expect(primerFor('terset', text)).toBe(rulesFor(text));
    }
    expect(FORMATS).toEqual(['json-compact', 'json-pretty', 'toon', 'terset']);
    expect(formatSchema.options).toEqual([...FORMATS, 'csv', 'markdown-table']);
  });

  it('fits rules to the valid text before structural damage', () => {
    const tasks = plan([modelSchema.parse(fakeModel)], QUESTIONS, ['terset']);
    const expected = new Map(DATASETS.map(dataset => [dataset.name, {
      rules: rulesFor(encodeTerset(dataset.data)),
      data: encodeDataset('terset', dataset),
    }]));
    for (const task of tasks) {
      const fixture = expected.get(task.question.dataset);
      if (fixture === undefined) throw new Error('Missing dataset');
      expect(task.prompt.system).toBe(`Read the supplied data.\n\n${fixture.rules}`);
      expect(task.prompt.user).toContain(fixture.data);
    }
  });

  it('selects Terset from the CLI', async () => {
    const output: string[] = [];
    await main(['--dry-run', '--formats', 'terset'], text => output.push(text));
    expect(output.join('\n')).toContain('terset: 244 calls');
    expect(output.join('\n')).toContain('planned calls: 244');
  });

  it('writes child tables by default and can pin 1.4', () => {
    const lines = Array.from({ length: 8 }, (_, value) => ({ purchase_order_reference_for_audit: value }));
    const data = { orders: [{ lines }, { lines: [] }] };
    const text = encode('terset', data);
    expect(text).toContain('lines[]');
    expect(text).toBe(encode('terset', data, '1.7'));
    expect(encode('terset', data, '1.4')).not.toContain('lines[]');
  });

  it('defaults to 1.7 from the CLI and accepts a 1.6 override', async () => {
    const args = ['--dry-run', '--formats', 'terset', '--suite', 'budgets', '--datasets', 'budget-uniform-80', '--limit', '1'];
    const defaultOutput: string[] = [];
    const currentOutput: string[] = [];
    const previousOutput: string[] = [];
    await main(args, text => defaultOutput.push(text));
    await main([...args, '--terset-format', '1.7'], text => currentOutput.push(text));
    await main([...args, '--terset-format', '1.6'], text => previousOutput.push(text));
    expect(defaultOutput).toEqual(currentOutput);
    expect(defaultOutput).not.toEqual(previousOutput);
  });

  it('plans all formats by default without constructing a network request', async () => {
    const fetcher = vi.fn<typeof fetch>().mockRejectedValue(new Error('Network forbidden'));
    vi.stubGlobal('fetch', fetcher);
    try {
      const output: string[] = [];
      await main(['--dry-run'], text => output.push(text));
      expect(output.join('\n')).toContain('planned calls: 976');
      for (const format of FORMATS) expect(output.join('\n')).toContain(`  ${format}: 244 calls`);
      expect(fetcher).not.toHaveBeenCalled();
    } finally { vi.unstubAllGlobals(); }
  });

  it.each(DATASETS.filter(dataset => dataset.corruption))('retains original N and headers in $name', dataset => {
    const employees = dataset.data.employees;
    if (!Array.isArray(employees)) throw new Error('Missing employees');
    const valid = encode('terset', dataset.data);
    const damaged = encodeDataset('terset', dataset);
    expect(damaged.split('\n').slice(0, 2)).toEqual([`employees[${employees.length}]:`, valid.split('\n')[1]]);
    if (dataset.corruption?.kind === 'control') expect(decode('terset', damaged)).toEqual(dataset.data);
    else if (dataset.corruption?.kind === 'missing-fields') {
      expect(damaged).not.toBe(valid);
      let decoded: unknown;
      try { decoded = decode('terset', damaged); } catch { decoded = undefined; }
      if (decoded !== undefined) expect(decoded).not.toEqual(dataset.data);
    } else {
      expect(damaged).not.toBe(valid);
      expect(() => decode('terset', damaged)).toThrow();
    }
    if (dataset.corruption?.kind === 'truncated') expect(damaged.split('\n')).toHaveLength(employees.length + 2 - dataset.corruption.removeRecordCount);
    if (dataset.corruption?.kind === 'extra-rows') expect(damaged.split('\n')).toHaveLength(employees.length + 2 + dataset.corruption.appendRecords.length);
  });
});
