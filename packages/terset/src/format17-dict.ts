// Format 1.7 dictionary. The first line `@dict ["a","b"]` lists shared text.
// In the rest of the document ^0 to ^z insert entry 0 to 35 and ^^ is a
// literal ^. Entries are chosen only when they save estimated tokens.
export const DICT_PREFIX = "@dict ";
const INDEX = "0123456789abcdefghijklmnopqrstuvwxyz";
const SEGMENT = /[\p{L}\p{N}_]+(?:[-./:@][\p{L}\p{N}_]+)*/gu;
const COMPONENT = /[\p{L}\p{N}_]+/gu;
const PIECE = / ?\p{L}+| ?\p{N}{1,3}| ?[^\s\p{L}\p{N}]+|\s+/gu;
const WORD = /\p{L}/u;
const SYMBOL = /[^\s\p{L}\p{N}]/u;
const MIN_TERM = 5;
const MAX_TERM = 256;
const MIN_USES = 3;
const MARKER_TOKENS = 2;

/** A tokenizer-free token estimate: words by length, digit triples, symbol runs. */
export function estimateTokens(text: string): number {
  let quarters = 0;
  for (const [piece] of text.matchAll(PIECE)) {
    const length = piece.trim().length;
    quarters += WORD.test(piece) ? 4 * Math.ceil(length / 7) : SYMBOL.test(piece) ? (length <= 2 ? 4 : length + 2) : 4;
  }
  return Math.ceil(quarters / 4);
}

function addSegments(cell: string, found: Set<string>): void {
  for (const match of cell.matchAll(SEGMENT)) {
    const segment = match[0];
    found.add(segment);
    const parts = Array.from(segment.matchAll(COMPONENT));
    for (const [startIndex, start] of parts.entries()) {
      for (const end of parts.slice(startIndex, startIndex + 4)) {
        found.add(segment.slice(start.index, end.index + end[0].length));
      }
    }
  }
}

function candidateTerms(text: string): string[] {
  const frequencies = new Map<string, number>();
  for (const cell of text.split(/[\n\t]/u)) {
    const found = new Set<string>([cell]);
    addSegments(cell, found);
    for (const term of found) {
      if (term.length < MIN_TERM || term.length > MAX_TERM || term.includes("^")) continue;
      frequencies.set(term, (frequencies.get(term) ?? 0) + 1);
    }
  }
  const scored: { term: string; gain: number }[] = [];
  for (const [term, uses] of frequencies) {
    if (uses < MIN_USES) continue;
    const gain = uses * (estimateTokens(term) - MARKER_TOKENS) - estimateTokens(JSON.stringify(term)) - 1;
    if (gain > 0) scored.push({ term, gain });
  }
  return scored.sort((a, b) => b.gain - a.gain || (a.term < b.term ? -1 : a.term > b.term ? 1 : 0)).map(({ term }) => term);
}

const escapeRegex = (term: string): string => term.replace(/[.*+?^$(){}|[\]\\]/gu, "\\$&");

function substitute(text: string, terms: readonly string[]): string {
  const pattern = new RegExp([...terms].sort((a, b) => b.length - a.length || (a < b ? -1 : 1)).map(escapeRegex).join("|") + "|\\^", "gu");
  const used = new Map<string, number>();
  const body = text.replace(pattern, match => {
    if (match === "^") return "^^";
    const index = used.get(match) ?? used.size;
    used.set(match, index);
    return "^" + INDEX.charAt(index);
  });
  if (!used.size) return "";
  return DICT_PREFIX + JSON.stringify(Array.from(used.keys())) + "\n" + body;
}

/** Dictionary candidates for a document, smallest first by size tier. */
export function dictCandidates(text: string): string[] {
  const terms = candidateTerms(text);
  const sizes = new Set([1, 4, 8, 16, INDEX.length].map(size => Math.min(size, terms.length)));
  return [...sizes].filter(size => size > 0).map(size => substitute(text, terms.slice(0, size))).filter(Boolean);
}

/** Expand a dictionary document into its body text. */
export function expandDict(text: string): string {
  const newline = text.indexOf("\n");
  if (newline < 0) throw new SyntaxError("Missing dictionary body.");
  const parsed: unknown = JSON.parse(text.slice(DICT_PREFIX.length, newline));
  if (!Array.isArray(parsed) || parsed.length === 0 || parsed.length > INDEX.length) throw new SyntaxError("Invalid dictionary.");
  const terms: string[] = [];
  for (const term of parsed) {
    if (typeof term !== "string" || term.length < MIN_TERM || term.length > MAX_TERM || term.includes("^") || /[\t\n]/u.test(term)) {
      throw new SyntaxError("Invalid dictionary entry.");
    }
    terms.push(term);
  }
  return text.slice(newline + 1).replace(/\^(?:\^|[0-9a-z])?/gu, marker => {
    if (marker === "^^") return "^";
    const term = marker.length === 2 ? terms[INDEX.indexOf(marker.charAt(1))] : undefined;
    if (term === undefined) throw new SyntaxError("Invalid dictionary reference.");
    return term;
  });
}
