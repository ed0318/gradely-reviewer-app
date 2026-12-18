import { afterEach, describe, expect, it, vi } from 'vitest';

const stand = (name: string) => ({ [name]: Object.assign(() => null, { displayName: name }) });

vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  ...(await import('@/testing/hookHarness')).harnessHooks,
}));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/Eyebrow', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/PushedScreenHeader', () => import('@/testing/componentStubs'));
vi.mock('@/components/Screen', () => import('@/testing/componentStubs'));
vi.mock('@/components/Avatar', () => stand('Avatar'));
vi.mock('@/features/points/earnPointsSwitch', () => ({ isEarnPointsOn: false }));
vi.mock('@/features/account/components/settings/DevAdSwitch', () => stand('DevAdSwitch'));
vi.mock('@/features/account/components/settings/DevOfflineSwitch', () => stand('DevOfflineSwitch'));
vi.mock('@/features/account/components/settings/AppSection', () => stand('AppSection'));
vi.mock('@/features/account/components/settings/FromGradelySection', () => stand('FromGradelySection'));
vi.mock('@/features/account/components/settings/HelpSection', () => stand('HelpSection'));
vi.mock('@/features/account/components/settings/SettingsRows', () => stand('SettingsRows'));
vi.mock('@/features/account/hooks/useSignOut', () => ({ useSignOut: () => vi.fn() }));
vi.mock('@/features/account/profilePhoto', () => ({ resolvePhotoUri: () => null }));
vi.mock('@/features/backup/components/YourDataSection', () => stand('YourDataSection'));
vi.mock('@/features/study/components/StudyGoalsSection', () => stand('StudyGoalsSection'));
vi.mock('@/features/music/components/MusicSettingsSection', () => stand('MusicSettingsSection'));
// The dev-only mock preview entry reads __DEV__, which Node does not define.
vi.stubGlobal('__DEV__', false);
vi.mock('@/features/educationLevel/components/EducationLevelSection', () => stand('EducationLevelSection'));
vi.mock('@/features/points/components/NotificationsSection', () => stand('NotificationsSection'));
vi.mock('@/features/tour/TourScrollContext', () => ({ TourScrollContext: { Provider: Object.assign(() => null, { displayName: 'TourScrollProvider' }) }, useScrollViewScroller: () => null }));
vi.mock('@/features/tour/TourTarget', () => stand('TourTarget'));
vi.mock('@/state/AccountProvider', () => ({
  useSignedInSession: () => ({ profile: { firstName: 'Ana', lastName: 'Cruz', email: 'ana@example.com', photoPath: null } }),
}));
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => ({ balanceUnits: 40 }) }));

const { cleanupHooks, renderHook } = await import('@/testing/hookHarness');
const { allNamed, collectElements, nameOf, textsIn } = await import('@/testing/elementTree');
const { default: SettingsScreen } = await import('../../../../app/settings/index');

type Row = { label: string };

describe('the Settings screen', () => {
  afterEach(cleanupHooks);
  const tree = () => renderHook(() => SettingsScreen() as unknown).result;

  it('keeps only Points & history in the account card: the tour row has moved to From Gradely', () => {
    const rows = allNamed(tree(), 'SettingsRows')[0].props.rows as Row[];
    expect(rows.map((row) => row.label)).toEqual(['Points & history']);
  });

  it('shows From Gradely first under SETTINGS, then Low points alert, Study goals, Your data, Help and feedback and App', () => {
    const names = collectElements(tree()).map(nameOf);
    const order = ['Eyebrow', 'FromGradelySection', 'NotificationsSection', 'StudyGoalsSection', 'MusicSettingsSection', 'TourTarget', 'YourDataSection', 'HelpSection', 'AppSection'];
    const positions = order.map((name) => names.lastIndexOf(name));
    // The Eyebrow named SETTINGS comes before From Gradely, and each group after it follows the one before.
    expect(positions.every((position, index) => position >= 0 && (index === 0 || position > positions[index - 1]))).toBe(true);
    expect(allNamed(tree(), 'Eyebrow')[0].props.label).toBe('SETTINGS');
  });

  it('wraps Your data in the tour target the Backup step lights', () => {
    const target = allNamed(tree(), 'TourTarget')[0];
    expect(target.props.id).toBe('settings.backup');
    expect(allNamed(target, 'YourDataSection')).toHaveLength(1);
  });

  it('has no version line under Logout: the version is What\'s new\'s value', () => {
    expect(textsIn(tree()).join(' ')).not.toMatch(/Gradely Reviewer ·|v1\.0\.0/);
    expect(textsIn(tree()).at(-1)).toBe('Logout');
  });

  it('keeps the help rows out of the account card: they live in their own group', () => {
    const rows = allNamed(tree(), 'SettingsRows').flatMap((rows) => rows.props.rows as Row[]);
    expect(rows.map((row) => row.label).join(' ')).not.toMatch(/help|faq|feedback|fix a problem/i);
  });
});
