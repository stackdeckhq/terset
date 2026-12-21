// The CLI and the converter must refuse the same pasted JSON, so `npx @stackdeck/terset`
// never encodes a number or key that the /try page would flag.
import { describe, expect, it } from 'vitest';
import { losslessJsonProblem } from '../../../../packages/terset/src/cli-json.ts';
import { changedNumbers, hasRepeatedKey } from './convert.ts';

const INTEGER = /^-?\d+$/u;

const LITERALS = [
  '0', '-0', '1', '-1', '0.1', '1.50', '1e2', '1E+2', '-0.5e-3', '5e-324', '2.5e-324', '1e-400', '-1e-999', '1e400', '-1e400',
  '9007199254740991', '9007199254740992', '9007199254740993', '-9007199254740993', '9007199254740993e0', '9007199254740993.0',
  '1000000000000000100', '1000000000000000128', '1152921504606846976', '12345678901234567890', '0.10000000000000000001',
  '0.1000000000000000055511151231257827021181583404541015625', '1.7976931348623157e308', '1.7976931348623159e308',
  '123456789012345678e-2', '4.35', '0.30000000000000004', '3.141592653589793238', '1e21', '1e-7', '100e-2',
];

describe('CLI and converter refuse the same JSON', () => {
  it('agrees on every number literal that is not a plain integer', () => {
    for (const literal of LITERALS) {
      const json = `[${literal}]`;
      const cli = losslessJsonProblem(json) !== null;
      // Integer literals follow the CLI's stricter safe-integer rule, checked below.
      if (INTEGER.test(literal)) continue;
      expect(cli, literal).toBe(changedNumbers(json).length > 0);
    }
  });

  it('refuses every integer literal outside the safe range, and every one the converter refuses', () => {
    for (const literal of LITERALS.filter(text => INTEGER.test(text))) {
      const json = `[${literal}]`;
      const cli = losslessJsonProblem(json) !== null;
      expect(cli, literal).toBe(!Number.isSafeInteger(Number(literal)));
      if (changedNumbers(json).length > 0) expect(cli, literal).toBe(true);
    }
  });

  it('agrees on repeated keys at any depth', () => {
    for (const json of [
      '{"a":1,"a":2}', '{"a":1,"b":2}', '[{"a":1},{"a":2}]', '{"a":{"a":1}}', '[{"x":{"k":1,"\\u006b":1}}]',
      '{"a":"a","b":["a","a"]}', '{"k":[{"k":1}],"k2":{"k":{"k":1}}}', '{"x":{"y":1},"x":{"y":1}}', '{"":1,"":2}',
    ]) {
      expect(losslessJsonProblem(json) !== null, json).toBe(hasRepeatedKey(json));
    }
  });
});
