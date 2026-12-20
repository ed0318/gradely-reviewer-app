import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * A set opens by inserting its questions under it. FlashList v2 anchors on the first visible row by default, so the
 * list jumped: the tapped set went off-screen and the next set stayed put. Both set lists turn the anchoring off.
 */
const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
const SET_LISTS = ['app/settings/templates/[subjectKey].tsx', 'app/topic/[id]/templates/[subjectKey].tsx'];

describe.each(SET_LISTS)('%s', (file) => {
  it('turns maintainVisibleContentPosition off, so an opened set keeps its place', () => {
    const source = readFileSync(join(ROOT, file), 'utf8');
    expect(source).toMatch(/<FlashList[\s\S]*?maintainVisibleContentPosition=\{\{ disabled: true \}\}[\s\S]*?\/>/);
  });
});
