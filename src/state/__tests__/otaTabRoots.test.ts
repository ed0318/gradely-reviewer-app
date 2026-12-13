import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '..', '..', '..');

/**
 * The update modal shows on the tabs and nowhere else, so an exam being taken, a send or a backup (all pushed
 * screens) is never cut off. otaUpdates imports React Native and cannot load here, so its list is read from source.
 */
describe('the update modal tab roots', () => {
  const tabNames = [...readFileSync(join(root, 'app/(tabs)/_layout.tsx'), 'utf8').matchAll(/<Tabs\.Screen name="([^"]+)"/g)].map((m) => m[1]);
  const listed = /TAB_ROOTS = new Set\(\[([^\]]+)\]\)/.exec(readFileSync(join(root, 'src/state/otaUpdates.ts'), 'utf8'));
  const tabRoots = (listed?.[1] ?? '').split(',').map((entry) => entry.trim().replace(/'/g, ''));

  it('are exactly the tab screens', () => {
    expect(tabNames.length).toBeGreaterThan(0);
    expect(tabRoots).toEqual(tabNames.map((name) => (name === 'index' ? '/' : `/${name}`)));
  });

  it('leave out every pushed screen the update must never interrupt', () => {
    for (const path of ['/exam/1/take', '/exam/new', '/points/send', '/points/buy', '/settings/backup', '/topic/1']) {
      expect(tabRoots).not.toContain(path);
    }
  });
});
