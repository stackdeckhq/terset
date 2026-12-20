// In CI the gate type checks the Python quick start with mypy and fails when mypy is missing.
// So every workflow job that runs the gate must install the pinned mypy first.
import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const WORKFLOWS = new URL('../../../.github/workflows/', import.meta.url);
const GATE_STEP = /^\s+run: pnpm gate$/u;
const JOB_START = /^ {2}[\w-]+:$/u;
const MYPY_INSTALL = /^\s+run: python -m pip install --disable-pip-version-check mypy==[\d.]+$/u;
const TIMEOUT_MINUTES = /^ {4}timeout-minutes: (\d+)$/u;
const MIN_GATE_TIMEOUT_MINUTES = 40;

interface GateRun {
  /** The workflow file and job name owning the gate step. */
  readonly job: string;
  /** The workflow file and the line of its gate step. */
  readonly where: string;
  readonly installsMypy: boolean;
  readonly setsUpPython: boolean;
  readonly timeoutMinutes: number | null;
}

function gateRuns(): readonly GateRun[] {
  const runs: GateRun[] = [];
  for (const file of readdirSync(WORKFLOWS).filter((name) => name.endsWith('.yml'))) {
    const lines = readFileSync(new URL(file, WORKFLOWS), 'utf8').split('\n');
    let jobStart = 0;
    let jobName = '';
    lines.forEach((line, index) => {
      if (JOB_START.test(line)) {
        jobStart = index;
        jobName = line.trim().slice(0, -1);
      }
      if (!GATE_STEP.test(line)) return;
      const before = lines.slice(jobStart, index);
      const timeoutMatch = before.map((earlier) => TIMEOUT_MINUTES.exec(earlier)).find((match) => match !== null);
      runs.push({
        job: `${file}:${jobName}`,
        where: `${file}:${String(index + 1)}`,
        installsMypy: before.some((earlier) => MYPY_INSTALL.test(earlier)),
        setsUpPython: before.some((earlier) => earlier.includes('uses: actions/setup-python@')),
        timeoutMinutes: timeoutMatch ? Number(timeoutMatch[1]) : null,
      });
    });
  }
  return runs;
}

it('installs mypy, on a Python the workflow set up, before every gate run', () => {
  const runs = gateRuns();
  expect(runs.map((run) => run.job).sort()).toEqual([
    'ci.yml:gate',
    'deploy.yml:deploy',
    'release.yml:release-checks',
  ]);
  expect(runs.filter((run) => !run.installsMypy || !run.setsUpPython).map((run) => run.where)).toEqual([]);
});

it('gives every gate job enough wall time for the full test suite on 2-vCPU runners', () => {
  const runs = gateRuns();
  expect(
    runs
      .filter((run) => run.timeoutMinutes === null || run.timeoutMinutes < MIN_GATE_TIMEOUT_MINUTES)
      .map((run) => `${run.job} (${String(run.timeoutMinutes)}m)`),
  ).toEqual([]);
});
