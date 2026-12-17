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

  it('is named From Gradely with the summary Take the tour', () => {
    expect(section().props).toMatchObject({ title: 'From Gradely', summary: 'Take the tour · Templates' });
  });

  it('leads with the brand tile, hidden from screen readers, and no icon box', () => {
    const leading = section().props.leading as { props: Record<string, unknown>; type: unknown };
    expect(leading.props.accessibilityElementsHidden).toBe(true);
    expect(leading.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(allNamed(leading, 'AppIconTile')[0].props.size).toBe(32);
    expect(section().props.icon).toBeUndefined();
  });

  it('holds only Take the tour, with its hint: the guide moved to Help and feedback', () => {
    const rows = section().props.rows as Row[];
    expect(rows.map((row) => row.label)).toEqual(['Take the tour', 'Templates']);
    expect(rows[0].icon).toBe('tour');
    expect(rows[0].hint).toBe(`${TOUR_LENGTH} steps, about ${TOUR_MINUTES} minutes`);
    expect(rows[0].hint).toBe('12 steps, about 8 minutes');
  });

  it('starts the tour from its row and goes nowhere', () => {
    (section().props.rows as Row[])[0].onPress();
    expect(takeTheTour).toHaveBeenCalledTimes(1);
    expect(router.push).not.toHaveBeenCalled();
  });
});
