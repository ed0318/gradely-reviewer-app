import { describe, expect, it } from 'vitest';
import { watchReturn, type ReturnWatch } from '../cardReturn';

/** Walks a list of pathnames the way the hook does, and says at which one the card came back (or null). */
function walk(paths: string[], place: Parameters<typeof watchReturn>[2]): string | null {
  let watch: ReturnWatch | null = null;
  for (const pathname of paths) {
    const result = watchReturn(watch, pathname, place);
    watch = result.watch;
    if (result.isDue) return pathname;
  }
  return null;
}

describe('when the card comes back after a final tap (D18)', () => {
  it('stays hidden while the person is still on the screen they tapped on, tab or not', () => {
    expect(walk(['/topics', '/topics', '/topics'], '/topics')).toBeNull();
    expect(walk(['/settings', '/settings'], '/settings')).toBeNull();
  });

  it('comes back on the first tab landing after leaving the screen', () => {
    expect(walk(['/exams', '/exam/new', '/exams'], '/exams')).toBe('/exams');
    expect(walk(['/', '/topics'], '/')).toBe('/topics');
    expect(walk(['/exams/e1', '/exams'], '/exams')).toBe('/exams');
  });

  it('comes back on the step\'s own screen when that is not a tab', () => {
    expect(walk(['/settings', '/settings/backup', '/settings'], '/settings')).toBe('/settings');
  });

  it('does not come back on a screen that is neither the place nor a tab', () => {
    expect(walk(['/topics', '/topic/t1', '/topic/t1/import'], '/topics')).toBeNull();
    expect(walk(['/settings', '/settings/backup'], '/settings')).toBeNull();
  });

  it('comes back after the Send screen, where the tour is hidden, on the Points tab', () => {
    expect(walk(['/points', '/points/send', '/points'], '/points')).toBe('/points');
  });
});
