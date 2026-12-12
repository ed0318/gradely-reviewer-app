import { describe, expect, it } from 'vitest';
import type { AutoBackupSetting } from '@/db/records';
import { backupSettingPatched } from '../cache';

const HELD: AutoBackupSetting = { isEnabled: true, frequency: 'weekly', lastRunAt: 7 };
const apply = (patch: Parameters<typeof backupSettingPatched>[0]) => backupSettingPatched(patch)(HELD, ['settings', 'backup']);

describe('backupSettingPatched', () => {
  it('turns the switch off and keeps the frequency and the last-run time', () => {
    expect(apply({ isEnabled: false })).toEqual({ isEnabled: false, frequency: 'weekly', lastRunAt: 7 });
  });

  it('changes the frequency and keeps the rest', () => {
    expect(apply({ frequency: 'daily' })).toEqual({ isEnabled: true, frequency: 'daily', lastRunAt: 7 });
  });

  it('gives back the very same object when the tap changes nothing, so nothing draws and nothing reads', () => {
    expect(apply({ isEnabled: true })).toBe(HELD);
    expect(apply({ frequency: 'weekly' })).toBe(HELD);
    expect(apply({})).toBe(HELD);
  });

  it('does not change the object it was given', () => {
    apply({ frequency: 'monthly' });
    expect(HELD).toEqual({ isEnabled: true, frequency: 'weekly', lastRunAt: 7 });
  });
});
