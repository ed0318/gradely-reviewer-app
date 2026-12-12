import { beforeEach, describe, expect, it, vi } from 'vitest';

const takeTheTour = vi.fn();
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/components/AppIconTile', () => ({ AppIconTile: Object.assign(() => null, { displayName: 'AppIconTile' }) }));
vi.mock('@/features/account/components/settings/SettingsSection', () => import('@/testing/componentStubs'));
vi.mock('@/features/tour/hooks/useTakeTheTour', () => ({ useTakeTheTour: () => takeTheTour }));

const { router } = await import('expo-router');
const { allNamed, callComponent } = await import('@/testing/elementTree');
const { FromGradelySection } = await import('@/features/account/components/settings/FromGradelySection');
const { TOUR_LENGTH, TOUR_MINUTES } = await import('@/features/tour/steps');

type Row = { icon: string; label: string; hint: string; onPress: () => void };

describe('Settings → From Gradely', () => {
  beforeEach(() => vi.clearAllMocks());
  const section = () => allNamed(callComponent(FromGradelySection, {}), 'SettingsSection')[0];

  it('is named From Gradely with the summary Tour and guide', () => {
    expect(section().props).toMatchObject({ title: 'From Gradely', summary: 'Tour and guide' });
  });

  it('leads with the brand tile, hidden from screen readers, and no icon box', () => {
    const leading = section().props.leading as { props: Record<string, unknown>; type: unknown };
    expect(leading.props.accessibilityElementsHidden).toBe(true);
    expect(leading.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(allNamed(leading, 'AppIconTile')[0].props.size).toBe(32);
    expect(section().props.icon).toBeUndefined();
  });

  it('lists Take the tour, then How to use the Reviewer, with their hints', () => {
    const rows = section().props.rows as Row[];
    expect(rows.map((row) => row.label)).toEqual(['Take the tour', 'How to use the Reviewer']);
    expect(rows.map((row) => row.icon)).toEqual(['tour', 'guide']);
    expect(rows[0].hint).toBe(`${TOUR_LENGTH} steps, about ${TOUR_MINUTES} minutes`);
    expect(rows[0].hint).toBe('12 steps, about 8 minutes');
    expect(rows[1].hint).toBe('16 steps, by part');
  });

  it('starts the tour from the first row and opens the guide from the second', () => {
    const rows = section().props.rows as Row[];
    rows[0].onPress();
    expect(takeTheTour).toHaveBeenCalledTimes(1);
    expect(router.push).not.toHaveBeenCalled();
    rows[1].onPress();
    expect(router.push).toHaveBeenCalledWith('/settings/guide');
  });
});
