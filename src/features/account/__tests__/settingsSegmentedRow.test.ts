import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/Divider', () => import('@/testing/componentStubs'));
vi.mock('@/components/Row', () => ({ Row: Object.assign(() => null, { displayName: 'Row' }) }));
vi.mock('@/components/Segmented', () => ({ Segmented: Object.assign(() => null, { displayName: 'Segmented' }) }));
vi.mock('../components/settings/SettingsSwitchRow', () => ({ SettingsSwitchRow: Object.assign(() => null, { displayName: 'SettingsSwitchRow' }) }));

const { allNamed } = await import('@/testing/elementTree');
const { SettingsRows } = await import('../components/settings/SettingsRows');
const { SettingsSegmentedRow } = await import('../components/settings/SettingsSegmentedRow');

const options = [
  { key: 'a', label: 'A' },
  { key: 'b', label: 'B' },
];

describe('a settings row that is a choice', () => {
  it('is drawn as a segmented row, not a plain row', () => {
    const onChange = vi.fn();
    const tree = SettingsRows({ rows: [{ icon: 'repeat', label: 'Show it', hint: 'Hint', segmented: { options, value: 'a', onChange } }] });
    expect(allNamed(tree, 'Row')).toHaveLength(0);
    const row = allNamed(tree, 'SettingsSegmentedRow')[0];
    expect(row.props).toMatchObject({ label: 'Show it', hint: 'Hint', value: 'a', options, onChange });
  });

  it('gives its options to the Segmented control inside a labelled radio group', () => {
    const onChange = vi.fn();
    const tree = SettingsSegmentedRow({ icon: 'repeat', label: 'Show it', options, value: 'b', onChange });
    expect(allNamed(tree, 'Segmented')[0].props).toMatchObject({ options, value: 'b', onChange, wrapAtLargeText: true });
    expect(JSON.stringify(allNamed(tree, 'View').map((view) => view.props.accessibilityRole))).toContain('radiogroup');
  });
});
