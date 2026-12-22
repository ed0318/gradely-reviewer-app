import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * A stable High School Mathematics for tests that count its questions (60). Grade batches add sets to `hs-mathematics`, so a test that
 * needs a known number reads only the sets that shipped before grades: `existingTemplatesFrozen.json` lists them (id and content hash),
 * and the frozen check keeps their questions as they are. Tests only; app code never imports this.
 */
type FrozenList = { sets: Record<string, string> };

const frozen = JSON.parse(readFileSync(fileURLToPath(new URL('../features/templates/__tests__/existingTemplatesFrozen.json', import.meta.url)), 'utf8')) as FrozenList;

export const ORIGINAL_MATHEMATICS_SET_IDS: readonly string[] = Object.keys(frozen.sets).filter((id) => id.startsWith('hs-mathematics-'));

/** The sets given, less any added after the original three, in their own order. */
export function keepOriginalMathematicsSets<T extends { id: string }>(templates: readonly T[]): T[] {
  return templates.filter((template) => ORIGINAL_MATHEMATICS_SET_IDS.includes(template.id));
}
