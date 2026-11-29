import { rulesFor, encode as encodeTerset } from '@stackdeck/terset';
import { describe, expect, it, vi } from 'vitest';
import { main } from './cli.ts';
import { DATASETS, QUESTIONS } from './data.ts';
import { decode, encode, encodeDataset, primerFor } from './formats.ts';
import { plan } from './plan.ts';
import fakeModel from '../fixtures/fake-model.json' with { type: 'json' };
import { FORMATS, formatSchema, modelSchema, tersetFormatSchema } from './schema.ts';

describe('Terset package integration', () => {
  it.each(DATASETS)('uses the package and round trips $name before damage', dataset => {
    const text = encode('terset', dataset.data);
    expect(text).toBe(encodeTerset(dataset.data));
    expect(JSON.stringify(decode('terset', text))).toBe(JSON.stringify(dataset.data));
  });

  it('defaults to format 1.4 and can pin 1.3', () => {
    const data = {
      schedule: [
        { time: 9, room: 'Oak', index: 1, session: 'Maps' },
        { index: 2 },
        { time: 12, room: 'Pine', index: 3, session: 'Skies' },
      ],
    };
    const text = 'schedule[3]:\ntime\troom\tindex\tsession\tname=value\n9\tOak\tindex=1\tMaps\nindex=2\n12\tPine\tindex=3\tSkies';
    expect(encode('terset', data)).toBe(text);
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

  it('uses the fitted package primer and supports only the four formats', () => {
    expect(primerFor('terset', encodeTerset({ value: 'SAME-DATA' }))).toBe('');
    for (const dataset of DATASETS) {
      const text = encodeTerset(dataset.data);
      expect(primerFor('terset', text)).toBe(rulesFor(text));
    }
    expect(FORMATS).toEqual(['json-compact', 'json-pretty', 'toon', 'terset']);
    expect(formatSchema.options).toEqual(FORMATS);
  });

  it('fits rules to the valid text before structural damage', () => {
    const tasks = plan([modelSchema.parse(fakeModel)], QUESTIONS, ['terset']);
    for (const task of tasks) {
      const dataset = DATASETS.find(dataset => dataset.name === task.question.dataset);
      if (dataset === undefined) throw new Error('Missing dataset');
      const valid = encodeTerset(dataset.data);
      expect(task.prompt.system).toBe(`Read the supplied data.\n\n${rulesFor(valid)}`);
      expect(task.prompt.user).toContain(encodeDataset('terset', dataset));
    }
  });

  it('selects Terset from the CLI', async () => {
    const output: string[] = [];
    await main(['--dry-run', '--formats', 'terset'], text => output.push(text));
    expect(output.join('\n')).toContain('terset: 244 calls');
    expect(output.join('\n')).toContain('planned calls: 244');
  });

  it('opts in to Terset 1.5 from the CLI', async () => {
    const output: string[] = [];
    await main(['--dry-run', '--formats', 'terset', '--terset-format', '1.5'], text => output.push(text));
    expect(output.join('\n')).toContain('terset: 244 calls');
    const lines = Array.from({ length: 8 }, (_, value) => ({ purchase_order_reference_for_audit: value }));
    const data = { orders: [{ lines }, { lines: [] }] };
    expect(encode('terset', data, tersetFormatSchema.parse('1.5'))).toContain('lines[]');
    expect(encode('terset', data)).toBe(encode('terset', data, '1.4'));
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
    else {
      expect(damaged).not.toBe(valid);
      expect(() => decode('terset', damaged)).toThrow();
    }
    if (dataset.corruption?.kind === 'truncated') expect(damaged.split('\n')).toHaveLength(employees.length + 2 - dataset.corruption.removeRecordCount);
    if (dataset.corruption?.kind === 'extra-rows') expect(damaged.split('\n')).toHaveLength(employees.length + 2 + dataset.corruption.appendRecords.length);
  });
});
