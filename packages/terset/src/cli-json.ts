// Raw JSON checks the CLI runs before it encodes, so the output holds the data the user typed.
// JSON.parse silently rounds some numbers and keeps only the last value of a repeated key.
// The checks match the /try converter (apps/site/src/lib/convert.ts), which a parity test enforces.
// No runtime dependencies: this ships inside the npm package.

// A JSON number literal, matched where the scan stands. The text already parsed, so it is well formed.
const NUMBER_LITERAL = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
// A decimal as JSON writes it or as String(number) prints it. Infinity and NaN do not match.
const DECIMAL = /^(-?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/u;
// A literal with no fraction and no exponent. Other JSON readers keep these as exact integers.
const INTEGER = /^-?\d+$/u;
// A literal longer than this is cut short in the message, so it stays on one line.
const SHOWN_CHARS = 40;

const SAFE_RANGE = 'Integer exceeds IEEE-754 safe range; quote large IDs as strings';

/** A decimal reduced to sign, significant digits and power of ten, so 1.50, 15e-1 and 1.5 all give "15e-1". */
function canonicalDecimal(decimal: string): string | null {
  const match = DECIMAL.exec(decimal);
  if (match === null) return null;
  const [, sign = '', whole = '', fraction = '', exponent = '0'] = match;
  const digits = `${whole}${fraction}`.replace(/^0+/u, '');
  if (digits === '') return '0';
  let end = digits.length;
  while (digits.charAt(end - 1) === '0') end -= 1;
  const significant = digits.slice(0, end);
  const power = Number(exponent) - fraction.length + digits.length - significant.length;
  return `${sign}${significant}e${String(power)}`;
}

/** Whether a finite double holds exactly the decimal `typed`, given in canonicalDecimal's form. */
function holdsExactly(value: number, typed: string): boolean {
  if (value === 0) return typed === '0';
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, value);
  const bits = view.getBigUint64(0);
  const biased = Number((bits >> 52n) & 0x7ffn);
  const fraction = bits & 0xf_ffff_ffff_ffffn;
  let mantissa = biased === 0 ? fraction : fraction | (1n << 52n);
  let power = (biased === 0 ? 1 : biased) - 1075;
  while (power < 0 && (mantissa & 1n) === 0n) {
    mantissa >>= 1n;
    power += 1;
  }
  const sign = value < 0 ? '-' : '';
  if (power >= 0) return typed === canonicalDecimal(`${sign}${(mantissa << BigInt(power)).toString()}`);
  const exponent = `e${String(power)}`;
  return typed.endsWith(exponent) && typed === `${sign}${(mantissa * 5n ** BigInt(-power)).toString()}${exponent}`;
}

function shorten(text: string): string {
  return text.length > SHOWN_CHARS ? `${text.slice(0, SHOWN_CHARS)}...` : text;
}

/** Why a number literal would not survive JSON.parse, or null when it keeps its value and its digits. */
function numberProblem(literal: string): string | null {
  const value = Number(literal);
  if (INTEGER.test(literal)) {
    return Number.isSafeInteger(value) && BigInt(literal).toString() === String(value) ? null : SAFE_RANGE;
  }
  const shown = shorten(literal);
  const fix = 'quote it as a string to keep every digit';
  if (!Number.isFinite(value)) return `${shown} is too large for a JavaScript number; ${fix}`;
  const typed = canonicalDecimal(literal);
  const printsSame = typed === canonicalDecimal(String(value));
  if (printsSame) return null;
  if (typed !== null && holdsExactly(value, typed)) return `${shown} would print as ${String(value)}; ${fix}`;
  const held = Object.is(value, -0) ? '-0' : Number.isInteger(value) ? BigInt(value).toString() : String(value);
  return `${shown} would become ${shorten(held)}; ${fix}`;
}

/** The index just past the string that opens at `start`. JSON strings hold no raw newlines. */
function afterString(json: string, start: number): number {
  let index = start + 1;
  while (index < json.length) {
    const char = json.charAt(index);
    if (char === '\\') index += 2;
    else if (char === '"') return index + 1;
    else index += 1;
  }
  return index;
}

/** An object or array open at the scan point. An object keeps the keys it has so far. */
type Open = { readonly keys: Set<string>; expectKey: boolean } | null;

/**
 * The first reason valid JSON text would change before it is encoded, or null when it would not.
 * A number changes when JSON.parse holds a different value or prints it with other digits.
 * An integer literal must also be a safe integer. A key changes when one object repeats it.
 * Digits inside strings are skipped, and keys compare by their decoded text.
 */
export function losslessJsonProblem(json: string): string | null {
  // One entry per open bracket. A loop, not recursion, so deep nesting is safe.
  const open: Open[] = [];
  let line = 1;
  let index = 0;
  while (index < json.length) {
    const char = json.charAt(index);
    const top = open.at(-1) ?? null;
    if (char === '"') {
      const end = afterString(json, index);
      if (top?.expectKey === true) {
        const key: unknown = JSON.parse(json.slice(index, end));
        if (typeof key === 'string') {
          if (top.keys.has(key)) return `Line ${String(line)}: repeated key ${shorten(JSON.stringify(key))}; JSON keeps only its last value, so give each key once`;
          top.keys.add(key);
        }
        top.expectKey = false;
      }
      index = end;
      continue;
    }
    if (char === '-' || (char >= '0' && char <= '9')) {
      NUMBER_LITERAL.lastIndex = index;
      const literal = NUMBER_LITERAL.exec(json)?.[0] ?? char;
      const problem = numberProblem(literal);
      if (problem !== null) return `Line ${String(line)}: ${problem}`;
      index += literal.length;
      continue;
    }
    if (char === '{') open.push({ keys: new Set(), expectKey: true });
    else if (char === '[') open.push(null);
    else if (char === '}' || char === ']') open.pop();
    else if (char === ',' && top !== null) top.expectKey = true;
    // LF, CR and CRLF each end a line. The CR of a CRLF waits for its LF, so the pair counts once.
    else if (char === '\n' || (char === '\r' && json.charAt(index + 1) !== '\n')) line += 1;
    index += 1;
  }
  return null;
}
