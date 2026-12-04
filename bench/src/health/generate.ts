import type { Dataset, Question } from '../schema.ts';

const SEED = 20261204;
const END_DAY_UTC = Date.UTC(2026, 9, 30); // 2026-10-30
const DAY_MS = 86_400_000;

const DAILY_NOTES = ['travel day', 'long run', 'late meal', 'rest day', 'strength session'] as const;
const MEASUREMENT_NOTES = ['post workout', 'morning reading', 'travel day', 'after flight'] as const;
const MEASUREMENT_SPECS = [
  { metric: 'sleep_min', unit: 'min', source: 'wearable_ring', sourceType: 'wearable', hour: 7, minute: 5, min: 340, span: 190 },
  { metric: 'resting_hr', unit: 'bpm', source: 'wearable_ring', sourceType: 'wearable', hour: 7, minute: 10, min: 48, span: 18 },
  { metric: 'hrv_ms', unit: 'ms', source: 'wearable_ring', sourceType: 'wearable', hour: 7, minute: 12, min: 34, span: 54 },
  { metric: 'body_weight_kg', unit: 'kg', source: 'smart_scale', sourceType: 'scale', hour: 7, minute: 30, min: 68, span: 6 },
  { metric: 'steps', unit: 'steps', source: 'wearable_ring', sourceType: 'wearable', hour: 21, minute: 45, min: 3200, span: 12500 },
  { metric: 'active_kcal', unit: 'kcal', source: 'wearable_ring', sourceType: 'wearable', hour: 21, minute: 50, min: 260, span: 780 },
] as const;

type Quality = 'good' | 'low';

type DailyRow = {
  date: string; steps: number; activeKcal: number; restingHrBpm: number;
  hrvMs?: number; sleepMinutes?: number; sleepEfficiencyPct?: number;
  recoveryScore: number; source: string; note?: string;
};
type DailyPayload = {
  tool: 'read_health_data'; range: { start: string; end: string; days: number }; unitSystem: 'metric'; rows: DailyRow[];
};
type MetricPoint = { date: string; value: number; quality: Quality };
type MetricPayload = {
  tool: 'get_metric_history'; metric: 'hrv_ms'; unit: 'ms';
  range: { start: string; end: string; days: number };
  summary: { count: number; min: number; max: number; avg: number };
  dataHealth: { missingDays: number; coveragePct: number; source: 'wearable_ring' };
  points: MetricPoint[];
};
type MeasurementRow = {
  id: string; timestamp: string; metric: string; value: number; unit: string;
  source: string; sourceType: string; quality: Quality; note?: string;
};
type MeasurementsPayload = {
  tool: 'read_measurements'; range: { start: string; end: string; days: number }; rows: MeasurementRow[];
};

type HealthSuite = { datasets: Dataset[]; questions: Question[] };

function randomSource(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function required<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('Missing generated health value');
  return value;
}

function isoDate(dayOffsetFromStart: number, days: number): string {
  const startMs = END_DAY_UTC - (days - 1) * DAY_MS;
  return new Date(startMs + dayOffsetFromStart * DAY_MS).toISOString().slice(0, 10);
}

function sum<T>(items: readonly T[], value: (item: T) => number): number {
  return items.reduce((total, item) => total + value(item), 0);
}

function randInt(random: () => number, min: number, span: number): number {
  return min + Math.floor(random() * span);
}

function generateDaily(days: number, random: () => number): DailyPayload {
  const rows: DailyRow[] = [];
  for (let i = 0; i < days; i++) {
    const date = isoDate(i, days);
    const row: DailyRow = {
      date,
      steps: randInt(random, 3400, 12400),
      activeKcal: randInt(random, 280, 740),
      restingHrBpm: randInt(random, 49, 17),
      recoveryScore: randInt(random, 42, 56),
      source: 'wearable_ring',
    };
    if (random() >= 0.1) row.hrvMs = randInt(random, 34, 54);
    if (random() >= 0.08) {
      row.sleepMinutes = randInt(random, 345, 175);
      row.sleepEfficiencyPct = randInt(random, 80, 18);
    }
    if (random() < 0.16) row.note = required(DAILY_NOTES[Math.floor(random() * DAILY_NOTES.length)]);
    rows.push(row);
  }
  // Guarantee unique extremes for deterministic benchmark questions.
  const peakStepsIndex = Math.floor(days * 0.35);
  const lowHrIndex = Math.floor(days * 0.6);
  const peakRecoveryIndex = Math.floor(days * 0.78);
  required(rows[peakStepsIndex]).steps = 18420 + days;
  required(rows[lowHrIndex]).restingHrBpm = 45;
  required(rows[peakRecoveryIndex]).recoveryScore = 99;
  for (let i = 0; i < days; i++) {
    const row = required(rows[i]);
    if (i !== peakStepsIndex && row.steps >= 18420 + days) row.steps = 15200;
    if (i !== lowHrIndex && row.restingHrBpm <= 45) row.restingHrBpm = 49;
    if (i !== peakRecoveryIndex && row.recoveryScore >= 99) row.recoveryScore = 95;
  }
  return {
    tool: 'read_health_data',
    range: { start: isoDate(0, days), end: isoDate(days - 1, days), days },
    unitSystem: 'metric',
    rows,
  };
}

function generateMetricHistory(days: number, random: () => number): MetricPayload {
  const points: MetricPoint[] = [];
  for (let i = 0; i < days; i++) {
    if (i > 0 && i < days - 1 && random() < 0.1) continue;
    points.push({
      date: isoDate(i, days),
      value: randInt(random, 36, 52),
      quality: random() < 0.12 ? 'low' : 'good',
    });
  }
  const peakIndex = Math.floor(points.length * 0.42);
  const troughIndex = Math.floor(points.length * 0.71);
  required(points[peakIndex]).value = 96;
  required(points[troughIndex]).value = 28;
  for (let i = 0; i < points.length; i++) {
    const point = required(points[i]);
    if (i !== peakIndex && point.value >= 96) point.value = 88;
    if (i !== troughIndex && point.value <= 28) point.value = 34;
  }
  const values = points.map(point => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const avg = Math.round((sum(values, value => value) / values.length) * 10) / 10;
  const missingDays = days - points.length;
  const coveragePct = Math.round((points.length / days) * 1000) / 10;
  return {
    tool: 'get_metric_history',
    metric: 'hrv_ms',
    unit: 'ms',
    range: { start: isoDate(0, days), end: isoDate(days - 1, days), days },
    summary: { count: points.length, min, max, avg },
    dataHealth: { missingDays, coveragePct, source: 'wearable_ring' },
    points,
  };
}

function generateMeasurements(days: number, random: () => number): MeasurementsPayload {
  const rows: MeasurementRow[] = [];
  let seq = 1;
  for (let i = 0; i < days; i++) {
    const date = isoDate(i, days);
    for (const spec of MEASUREMENT_SPECS) {
      if (spec.metric === 'body_weight_kg' ? random() < 0.25 : random() < 0.08) continue;
      const value = spec.metric === 'body_weight_kg'
        ? Math.round((spec.min + random() * spec.span) * 10) / 10
        : randInt(random, spec.min, spec.span);
      const hh = String(spec.hour).padStart(2, '0');
      const mm = String(spec.minute).padStart(2, '0');
      const row: MeasurementRow = {
        id: `m-${String(seq).padStart(4, '0')}`,
        timestamp: `${date}T${hh}:${mm}:00Z`,
        metric: spec.metric,
        value,
        unit: spec.unit,
        source: spec.source,
        sourceType: spec.sourceType,
        quality: random() < 0.07 ? 'low' : 'good',
      };
      if (random() < 0.06) row.note = required(MEASUREMENT_NOTES[Math.floor(random() * MEASUREMENT_NOTES.length)]);
      rows.push(row);
      seq++;
    }
  }
  // Guarantee unique extremes for steps, resting_hr, and hrv_ms.
  const ensureExtreme = (metric: string, mode: 'max' | 'min', targetValue: number, fallbackValue: number): void => {
    const matching = rows.filter(row => row.metric === metric);
    const chosen = required(matching[Math.floor(matching.length * 0.55)]);
    chosen.value = targetValue;
    for (const row of matching) {
      if (row.id === chosen.id) continue;
      if (mode === 'max' && row.value >= targetValue) row.value = fallbackValue;
      if (mode === 'min' && row.value <= targetValue) row.value = fallbackValue;
    }
  };
  ensureExtreme('steps', 'max', 18950 + days, 14500);
  ensureExtreme('resting_hr', 'min', 44, 49);
  ensureExtreme('hrv_ms', 'max', 97, 86);
  return {
    tool: 'read_measurements',
    range: { start: isoDate(0, days), end: isoDate(days - 1, days), days },
    rows,
  };
}

function makeAsker(dataset: string): {
  questions: Question[];
  ask: (type: string, prompt: string, value: string | number, answerType?: Question['answerType']) => void;
} {
  const questions: Question[] = [];
  const ask = (type: string, prompt: string, value: string | number, answerType?: Question['answerType']): void => {
    questions.push({
      id: `${dataset}-${String(questions.length + 1).padStart(2, '0')}`,
      dataset,
      type,
      prompt,
      groundTruth: String(value),
      answerType: answerType ?? (typeof value === 'number' ? (Number.isInteger(value) ? 'integer' : 'number') : 'string'),
    });
  };
  return { questions, ask };
}

function boundedThreshold<T>(
  items: readonly T[],
  valueOf: (item: T) => number,
  keyOf: (item: T) => string,
  direction: 'ge' | 'le',
): { threshold: number; keys: string[] } {
  const sorted = [...new Set(items.map(valueOf))].sort((a, b) => (direction === 'ge' ? b - a : a - b));
  for (const threshold of sorted) {
    const keys = items.filter(item => (direction === 'ge' ? valueOf(item) >= threshold : valueOf(item) <= threshold)).map(keyOf);
    if (keys.length >= 2 && keys.length <= 8) return { threshold, keys };
  }
  throw new Error('Could not find bounded threshold');
}

function dailyQuestions(dataset: string, payload: DailyPayload): Question[] {
  const { questions, ask } = makeAsker(dataset);
  const { rows } = payload;
  const pickAt = (frac: number): DailyRow => required(rows[Math.floor(rows.length * frac)]);
  const r1 = pickAt(0.12);
  const r2 = pickAt(0.3);
  const r3 = pickAt(0.5);
  const r4 = pickAt(0.7);
  const rSleep = required(rows.find((row, index) => index >= Math.floor(rows.length * 0.4) && row.sleepMinutes !== undefined));

  ask('field-lookup', `What is the steps count on ${r1.date}?`, r1.steps);
  ask('field-lookup', `What is the activeKcal on ${r2.date}?`, r2.activeKcal);
  ask('field-lookup', `What is the restingHrBpm on ${r3.date}?`, r3.restingHrBpm);
  ask('field-lookup', `What is the recoveryScore on ${r4.date}?`, r4.recoveryScore);
  ask('field-lookup', `What is the sleepMinutes on ${rSleep.date}?`, required(rSleep.sleepMinutes));

  ask('count', 'How many daily rows are in the response?', rows.length);
  ask('count', 'How many daily rows include a note?', rows.filter(row => row.note !== undefined).length);
  ask('count', 'How many daily rows are missing hrvMs?', rows.filter(row => row.hrvMs === undefined).length);

  const maxSteps = required(rows.toSorted((a, b) => b.steps - a.steps)[0]);
  const minHr = required(rows.toSorted((a, b) => a.restingHrBpm - b.restingHrBpm)[0]);
  const maxRecovery = required(rows.toSorted((a, b) => b.recoveryScore - a.recoveryScore)[0]);
  ask('extreme', 'Which date has the highest steps count?', maxSteps.date, 'date');
  ask('extreme', 'Which date has the lowest restingHrBpm?', minHr.date, 'date');
  ask('extreme', 'Which date has the highest recoveryScore?', maxRecovery.date, 'date');

  const highSteps = boundedThreshold(rows, row => row.steps, row => row.date, 'ge');
  const highRec = boundedThreshold(rows, row => row.recoveryScore, row => row.date, 'ge');
  const lowHr = boundedThreshold(rows, row => row.restingHrBpm, row => row.date, 'le');
  ask('filtered-list', `List the dates in document order where steps is at least ${highSteps.threshold}.`, highSteps.keys.join(','), 'csv-list-ordered');
  ask('filtered-list', `List the dates in document order where recoveryScore is at least ${highRec.threshold}.`, highRec.keys.join(','), 'csv-list-ordered');
  ask('filtered-list', `List the dates in document order where restingHrBpm is at most ${lowHr.threshold}.`, lowHr.keys.join(','), 'csv-list-ordered');

  ask('sum', 'What is the total steps across the first 7 rows?', sum(rows.slice(0, 7), row => row.steps));
  ask('sum', 'What is the total activeKcal on rows that include a note?', sum(rows.filter(row => row.note !== undefined), row => row.activeKcal));

  ask('position', 'What is the date of the first row?', required(rows[0]).date, 'date');
  ask('position', 'What is the date of the last row?', required(rows.at(-1)).date, 'date');

  ask('multi-count', 'How many days have steps at least 10000 and recoveryScore at least 70?',
    rows.filter(row => row.steps >= 10000 && row.recoveryScore >= 70).length);
  ask('multi-count', 'How many days have hrvMs present and sleepMinutes at least 420?',
    rows.filter(row => row.hrvMs !== undefined && (row.sleepMinutes ?? 0) >= 420).length);
  return questions;
}

function metricQuestions(dataset: string, payload: MetricPayload): Question[] {
  const { questions, ask } = makeAsker(dataset);
  const { points } = payload;
  const pickAt = (frac: number): MetricPoint => required(points[Math.floor(points.length * frac)]);
  const p1 = pickAt(0.1);
  const p2 = pickAt(0.32);
  const p3 = pickAt(0.54);
  const p4 = pickAt(0.76);
  const p5 = pickAt(0.9);

  ask('field-lookup', `What is the value on ${p1.date}?`, p1.value);
  ask('field-lookup', `What is the value on ${p2.date}?`, p2.value);
  ask('field-lookup', `What is the value on ${p3.date}?`, p3.value);
  ask('field-lookup', `What is the quality on ${p4.date}?`, p4.quality);
  ask('field-lookup', `What is the value on ${p5.date}?`, p5.value);

  ask('meta-lookup', 'What is summary.count?', payload.summary.count);
  ask('meta-lookup', 'What is summary.min?', payload.summary.min);
  ask('meta-lookup', 'What is summary.max?', payload.summary.max);
  ask('meta-lookup', 'What is dataHealth.missingDays?', payload.dataHealth.missingDays);

  const highest = required(points.toSorted((a, b) => b.value - a.value)[0]);
  const lowest = required(points.toSorted((a, b) => a.value - b.value)[0]);
  ask('extreme', 'Which date has the highest value?', highest.date, 'date');
  ask('extreme', 'Which date has the lowest value?', lowest.date, 'date');
  ask('count', 'How many points have quality "good"?', points.filter(point => point.quality === 'good').length);

  const highVals = boundedThreshold(points, point => point.value, point => point.date, 'ge');
  const lowVals = boundedThreshold(points, point => point.value, point => point.date, 'le');
  const lowQualDates = points.filter(point => point.quality === 'low').map(point => point.date);
  ask('filtered-list', `List the dates in document order where value is at least ${highVals.threshold}.`, highVals.keys.join(','), 'csv-list-ordered');
  ask('filtered-list', `List the dates in document order where value is at most ${lowVals.threshold}.`, lowVals.keys.join(','), 'csv-list-ordered');
  ask('filtered-list', 'List the dates in document order where quality is "low".', lowQualDates.join(','), 'csv-list-ordered');

  ask('position', 'What is the date of the first point?', required(points[0]).date, 'date');
  ask('position', 'What is the date of the last point?', required(points.at(-1)).date, 'date');

  ask('count', 'How many points have value at least 60?', points.filter(point => point.value >= 60).length);
  ask('multi-count', 'How many points have value below 50 and quality "good"?',
    points.filter(point => point.value < 50 && point.quality === 'good').length);
  ask('sum', 'What is the sum of value for the first 5 points?', sum(points.slice(0, 5), point => point.value));
  return questions;
}

function measurementQuestions(dataset: string, payload: MeasurementsPayload): Question[] {
  const { questions, ask } = makeAsker(dataset);
  const { rows } = payload;
  const pickAt = (frac: number): MeasurementRow => required(rows[Math.floor(rows.length * frac)]);
  const m1 = pickAt(0.11);
  const m2 = pickAt(0.28);
  const m3 = pickAt(0.49);
  const m4 = pickAt(0.67);
  const m5 = pickAt(0.86);

  ask('field-lookup', `What is the metric of row "${m1.id}"?`, m1.metric);
  ask('field-lookup', `What is the value of row "${m2.id}"?`, m2.value);
  ask('field-lookup', `What is the unit of row "${m3.id}"?`, m3.unit);
  ask('field-lookup', `What is the timestamp of row "${m4.id}"?`, m4.timestamp);
  ask('field-lookup', `What is the source of row "${m5.id}"?`, m5.source);

  ask('count', 'How many measurement rows are in the response?', rows.length);
  ask('count', 'How many rows have source "smart_scale"?', rows.filter(row => row.source === 'smart_scale').length);
  ask('count', 'How many rows include a note?', rows.filter(row => row.note !== undefined).length);

  const maxSteps = required(rows.filter(row => row.metric === 'steps').toSorted((a, b) => b.value - a.value)[0]);
  const minHr = required(rows.filter(row => row.metric === 'resting_hr').toSorted((a, b) => a.value - b.value)[0]);
  const maxHrv = required(rows.filter(row => row.metric === 'hrv_ms').toSorted((a, b) => b.value - a.value)[0]);
  ask('extreme', 'Which row id has the highest value for metric "steps"?', maxSteps.id);
  ask('extreme', 'Which row id has the lowest value for metric "resting_hr"?', minHr.id);
  ask('extreme', 'Which row id has the highest value for metric "hrv_ms"?', maxHrv.id);

  const weights = rows.filter(row => row.metric === 'body_weight_kg');
  const highWeight = boundedThreshold(weights, row => row.value, row => row.id, 'ge');
  const sleepRows = rows.filter(row => row.metric === 'sleep_min');
  const highSleep = boundedThreshold(sleepRows, row => row.value, row => row.id, 'ge');
  const targetNote = required(MEASUREMENT_NOTES.find(note => {
    const count = rows.filter(row => row.note === note).length;
    return count >= 2 && count <= 10;
  }));
  const notedIds = rows.filter(row => row.note === targetNote).map(row => row.id);
  ask('filtered-list', `List the row ids in document order where metric is "body_weight_kg" and value is at least ${highWeight.threshold}.`,
    highWeight.keys.join(','), 'csv-list-ordered');
  ask('filtered-list', `List the row ids in document order where metric is "sleep_min" and value is at least ${highSleep.threshold}.`,
    highSleep.keys.join(','), 'csv-list-ordered');
  ask('filtered-list', `List the row ids in document order where note is "${targetNote}".`,
    notedIds.join(','), 'csv-list-ordered');

  ask('position', 'What is the id of the first measurement row?', required(rows[0]).id);
  ask('position', 'What is the id of the last measurement row?', required(rows.at(-1)).id);

  ask('multi-count', 'How many rows have metric "hrv_ms" and quality "good"?',
    rows.filter(row => row.metric === 'hrv_ms' && row.quality === 'good').length);
  ask('count', 'How many rows have sourceType "scale"?', rows.filter(row => row.sourceType === 'scale').length);
  ask('multi-count', 'How many rows have metric "sleep_min" and value at least 450?',
    rows.filter(row => row.metric === 'sleep_min' && row.value >= 450).length);
  ask('count', 'How many rows have unit "bpm"?', rows.filter(row => row.unit === 'bpm').length);
  return questions;
}

export function generateHealth(): HealthSuite {
  const random = randomSource(SEED);
  const daily30 = generateDaily(30, random);
  const daily90 = generateDaily(90, random);
  const metric30 = generateMetricHistory(30, random);
  const metric90 = generateMetricHistory(90, random);
  const measurements30 = generateMeasurements(30, random);
  const measurements90 = generateMeasurements(90, random);

  const entries: { name: string; description: string; data: Dataset['data']; questions: Question[] }[] = [
    { name: 'health-daily-30d', description: '30 days of synthetic daily wearable summaries with sparse optional HRV, sleep, and notes.', data: daily30, questions: dailyQuestions('health-daily-30d', daily30) },
    { name: 'health-daily-90d', description: '90 days of synthetic daily wearable summaries with sparse optional HRV, sleep, and notes.', data: daily90, questions: dailyQuestions('health-daily-90d', daily90) },
    { name: 'health-metric-30d', description: '30-day synthetic HRV history with summary and data-health metadata.', data: metric30, questions: metricQuestions('health-metric-30d', metric30) },
    { name: 'health-metric-90d', description: '90-day synthetic HRV history with summary and data-health metadata.', data: metric90, questions: metricQuestions('health-metric-90d', metric90) },
    { name: 'health-measurements-30d', description: '30 days of timestamped multi-source wearable and scale measurements.', data: measurements30, questions: measurementQuestions('health-measurements-30d', measurements30) },
    { name: 'health-measurements-90d', description: '90 days of timestamped multi-source wearable and scale measurements.', data: measurements90, questions: measurementQuestions('health-measurements-90d', measurements90) },
  ];

  return {
    datasets: entries.map(({ name, description, data }) => ({
      name, description, data, metadata: { supportsCSV: false, structureClass: 'nested', tabularEligibility: 0 },
    })),
    questions: entries.flatMap(entry => entry.questions),
  };
}

export function serializeHealth({ datasets, questions }: HealthSuite): Record<'datasets.json' | 'questions.json', string> {
  return { 'datasets.json': `${JSON.stringify(datasets, null, 2)}\n`, 'questions.json': `${JSON.stringify(questions, null, 2)}\n` };
}
