import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/features/account/components/settings/SettingsSection', () => import('@/testing/componentStubs'));
vi.mock('@/features/account/hooks/useRequiredUpdate', () => ({ INSTALLED_APP_VERSION: '1.1' }));

const { router } = await import('expo-router');
const { allNamed, callComponent } = await import('@/testing/elementTree');
const { HelpSection } = await import('@/features/account/components/settings/HelpSection');
const { AppSection } = await import('@/features/account/components/settings/AppSection');

type Row = { icon: string; label: string; hint?: string; value?: string; spokenLabel?: string; onPress: () => void };
const section = (component: unknown) => allNamed(callComponent(component, {}), 'SettingsSection')[0];

describe('Settings → Help and feedback', () => {
  beforeEach(() => vi.clearAllMocks());

  it('is named Help and feedback, with the chat icon and the summary Guide, FAQ, fixes, feedback', () => {
    expect(section(HelpSection).props).toMatchObject({ icon: 'chat', title: 'Help and feedback', summary: 'Guide, FAQ, fixes, feedback' });
  });

  it('lists the guide, the FAQ, Fix a problem and Send feedback, in that order, with their hints', () => {
    const rows = section(HelpSection).props.rows as Row[];
    expect(rows.map((row) => row.label)).toEqual(['How to use the Reviewer', 'FAQ, terms and privacy', 'Fix a problem', 'Send feedback']);
    expect(rows.map((row) => row.icon)).toEqual(['guide', 'faq', 'warning', 'chat']);
    expect(rows.map((row) => row.hint)).toEqual(['18 steps in 6 parts', 'Answers, terms and privacy policy', 'Log in, backups, points, updates', 'An idea, a problem or a question']);
  });

  it('opens each row\'s screen', () => {
    for (const row of section(HelpSection).props.rows as Row[]) row.onPress();
    expect(vi.mocked(router.push).mock.calls.map(([path]) => path)).toEqual(['/settings/guide', '/settings/faq', '/settings/help', '/settings/feedback']);
  });
});

describe('Settings → App', () => {
  it('has one row, What\'s new, valued with the installed version and read out as "version 1.1"', () => {
    expect(section(AppSection).props).toMatchObject({ icon: 'settings', title: 'App', summary: "What's new · v1.1" });
    const rows = section(AppSection).props.rows as Row[];
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ icon: 'info', label: "What's new", value: 'v1.1', spokenLabel: "What's new, version 1.1" });
    rows[0].onPress();
    expect(router.push).toHaveBeenCalledWith('/settings/whats-new');
  });
});
