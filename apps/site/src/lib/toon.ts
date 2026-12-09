// TOON for the /try page. Only that page imports this module, so home never loads the TOON encoder.
import { encode } from '@toon-format/toon';
import type { JsonRoot } from './format.ts';

/** TOON in its shorter form, comma or tab. The benchmark also takes the smaller of the two. */
export function toonBest(value: JsonRoot): string {
  const comma = encode(value);
  const tab = encode(value, { delimiter: '\t' });
  return tab.length < comma.length ? tab : comma;
}
