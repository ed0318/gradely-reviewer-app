import { describe, expect, it } from 'vitest';
import { findSubjectTemplates } from '@/features/templates/templateCatalog';
import { keepOriginalMathematicsSets, ORIGINAL_MATHEMATICS_SET_IDS } from '../originalMathematicsSets';

describe('the original High School Mathematics sets kept for tests that count them', () => {
  it('are the three sets that shipped before grades, 60 questions, whatever sets are added later', () => {
    expect(ORIGINAL_MATHEMATICS_SET_IDS).toHaveLength(3);
    const kept = keepOriginalMathematicsSets(findSubjectTemplates('hs-mathematics', null)?.templates ?? []);
    expect(kept.map((template) => template.id)).toEqual([...ORIGINAL_MATHEMATICS_SET_IDS]);
    expect(kept.flatMap((template) => template.items)).toHaveLength(60);
  });
});
