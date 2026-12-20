import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
const takeTheTour = vi.fn();
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/components/AppIconTile', () => ({ AppIconTile: Object.assign(() => null, { displayName: 'AppIconTile' }) }));
vi.mock('@/features/account/components/settings/SettingsSection', () => import('@/testing/componentStubs'));
vi.mock('@/features/tour/hooks/useTakeTheTour', () => ({ useTakeTheTour: () => takeTheTour }));

const { router } = await import('expo-router');
const { allNamed } = await import('@/testing/elementTree');
const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { FromGradelySection } = await import('@/features/account/components/settings/FromGradelySection');
const { TOUR_LENGTH, TOUR_MINUTES } = await import('@/features/tour/steps');

type Row = { icon: string; label: string; hint: string; onPress: () => void };

describe('Settings → From Gradely', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanupHooks());
  const section = () => allNamed(renderHook(() => FromGradelySection()).result, 'SettingsSection')[0];

  it('is named From Gradely with the summary Tour and question templates', () => {
    expect(section().props).toMatchObject({ title: 'From Gradely', summary: 'Tour and question templates' });
  });

  it('leads with the brand tile, hidden from screen readers, and no icon box', () => {
    const leading = section().props.leading as { props: Record<string, unknown>; type: unknown };
    expect(leading.props.accessibilityElementsHidden).toBe(true);
    expect(leading.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(allNamed(leading, 'AppIconTile')[0].props.size).toBe(32);
    expect(section().props.icon).toBeUndefined();
  });

  it('holds Take the tour, then Question templates, each with its icon and hint', () => {
    const rows = section().props.rows as Row[];
    expect(rows.map((row) => row.label)).toEqual(['Take the tour', 'Question templates']);
    expect(rows[0].icon).toBe('tour');
    expect(rows[0].hint).toBe(`${TOUR_LENGTH} steps, about ${TOUR_MINUTES} minutes`);
    expect(rows[0].hint).toBe('12 steps, about 8 minutes');
    expect(rows[1]).toMatchObject({ icon: 'subjects', hint: 'Practice questions for your level' });
  });

  it('starts the tour from its row and goes nowhere', () => {
    (section().props.rows as Row[])[0].onPress();
    expect(takeTheTour).toHaveBeenCalledTimes(1);
    expect(router.push).not.toHaveBeenCalled();
  });

  it('opens the templates once, even on a double tap, and starts no tour', () => {
    const row = (section().props.rows as Row[])[1];
    row.onPress();
    row.onPress();
    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith('/settings/templates');
    expect(takeTheTour).not.toHaveBeenCalled();
  });
});
