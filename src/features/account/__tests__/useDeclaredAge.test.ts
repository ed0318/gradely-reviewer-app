import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
const keystore = vi.hoisted(() => ({
  setItemAsync: vi.fn(async () => undefined),
  getItem: vi.fn((): string | null => null),
  getItemAsync: vi.fn(async () => null),
  deleteItemAsync: vi.fn(async () => undefined),
}));
vi.mock('expo-secure-store', () => keystore);

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { useDeclaredAge } = await import('../hooks/useDeclaredAge');
const { clearUnderAgeBlock } = await import('../underAgeBlock');

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-16T04:00:00Z') });
  clearUnderAgeBlock();
});
afterEach(() => {
  cleanupHooks();
  vi.useRealTimers();
});

function openDialog() {
  const form = renderHook(() => useDeclaredAge());
  form.result.open();
  return form;
}

describe('the age dialog', () => {
  it('opens with nothing picked and Continue off (AC1)', () => {
    const form = openDialog();
    expect(form.result).toMatchObject({ isOpen: true, isRefused: false, month: '', year: '', band: null, canContinue: false, showsGuardian: false });
    expect(form.result.readDeclaredAge()).toBeNull();
  });

  it('shows an unticked guardian box for 11 and 12, and Continue waits for the tick (AC2)', () => {
    const form = openDialog();
    form.result.setYear('2013');
    form.result.setMonth('12');
    expect(form.result).toMatchObject({ band: 'eleven_to_twelve', showsGuardian: true, isGuardianAgreed: false, canContinue: false });
    form.result.setGuardianAgreed(true);
    expect(form.result.canContinue).toBe(true);
    expect(form.result.readDeclaredAge()).toEqual({ birthYear: 2013, birthMonth: 12, isGuardianAgreed: true });
  });

  it('hides and clears the tick when the month moves to the 13-and-up band, and sends no tick (AC2)', () => {
    const form = openDialog();
    form.result.setYear('2013');
    form.result.setMonth('12');
    form.result.setGuardianAgreed(true);
    form.result.setMonth('11');
    expect(form.result).toMatchObject({ band: 'thirteen_plus', showsGuardian: false, isGuardianAgreed: false, canContinue: true });
    expect(form.result.readDeclaredAge()).toEqual({ birthYear: 2013, birthMonth: 11, isGuardianAgreed: false });
  });

  it('drops a month that has not come yet when the year changes to this one (AC6)', () => {
    vi.setSystemTime(new Date('2026-06-16T04:00:00Z'));
    const form = openDialog();
    form.result.setYear('2025');
    form.result.setMonth('11');
    form.result.setYear('2026');
    expect(form.result.month).toBe('');
    expect(form.result.monthOptions).toHaveLength(6);
  });

  it('refuses under 11: fields cleared, refusal shown, and the block outlives the dialog (AC5)', () => {
    const form = openDialog();
    form.result.setYear('2015');
    form.result.setMonth('12');
    expect(form.result.band).toBe('under_11');
    form.result.refuse();
    expect(form.result).toMatchObject({ isOpen: true, isRefused: true, month: '', year: '' });
    form.result.close();
    expect(form.result).toMatchObject({ isOpen: false, isRefused: false });
    form.result.open();
    expect(form.result).toMatchObject({ isOpen: true, isRefused: true });
  });

  it('shows the tick when the server demands it for a month this phone calls 13 and up, and a new month clears the demand (AC11)', () => {
    const form = openDialog();
    form.result.setYear('2013');
    form.result.setMonth('11');
    form.result.demandGuardian('Ask your parent or guardian, then tick the box to go on.');
    expect(form.result).toMatchObject({ showsGuardian: true, canContinue: false, message: 'Ask your parent or guardian, then tick the box to go on.' });
    form.result.setGuardianAgreed(true);
    expect(form.result.readDeclaredAge()).toMatchObject({ isGuardianAgreed: true });
    form.result.setMonth('10');
    expect(form.result).toMatchObject({ showsGuardian: false, message: null });
  });

  it('keeps the option lists cached while the dialog is open, and reads the clock again when it reopens', () => {
    const form = openDialog();
    const { monthOptions, yearOptions } = form.result;
    vi.setSystemTime(new Date('2026-12-16T04:00:01Z'));
    form.result.showMessage('Check your connection.');
    expect(form.result.yearOptions).toBe(yearOptions);
    expect(form.result.monthOptions).toBe(monthOptions);
    vi.setSystemTime(new Date('2027-01-02T04:00:00Z'));
    form.result.close();
    form.result.open();
    expect(form.result.yearOptions).not.toBe(yearOptions);
    expect(form.result.yearOptions[0]).not.toEqual(yearOptions[0]);
  });
});
