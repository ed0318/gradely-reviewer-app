import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PREFERENCES } from '../preferenceParsing';
import type { Preferences } from '../preferenceTypes';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));

const held = vi.hoisted(() => ({ state: null as unknown as { status: 'loading' | 'ready'; preferences: Preferences }, saved: [] as unknown[], requests: 0 }));

vi.mock('../hooks/usePreferences', () => ({ usePreferences: () => held.state }));
vi.mock('../preferenceActions', () => ({
  saveInspirationChoice: vi.fn(async (choice: unknown) => {
    held.saved.push(choice);
  }),
}));
vi.mock('@/features/inspiration/currentQuoteRequest', () => ({
  requestCurrentQuote: () => {
    held.requests += 1;
  },
}));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { useDailyInspirationSettingsRows } = await import('../hooks/useDailyInspirationSettingsRows');

function withInspiration(change: Partial<Preferences['inspiration']>, status: 'loading' | 'ready' = 'ready') {
  held.state = { status, preferences: { ...DEFAULT_PREFERENCES, inspiration: { ...DEFAULT_PREFERENCES.inspiration, ...change } } };
}
const rows = () => renderHook(() => useDailyInspirationSettingsRows()).result;

beforeEach(() => {
  held.saved = [];
  held.requests = 0;
  withInspiration({});
});
afterEach(cleanupHooks);

describe('the Daily inspiration rows in Settings › Notifications', () => {
  it('are the switch, Show it and See the current quote, in that order, while Daily inspiration is on', () => {
    expect(rows().map((row) => row.label)).toEqual(['Daily inspiration', 'Show it', 'See the current quote']);
  });

  it('hide Show it, and keep See the current quote, while Daily inspiration is off', () => {
    withInspiration({ isOn: false });
    expect(rows().map((row) => row.label)).toEqual(['Daily inspiration', 'See the current quote']);
  });

  it('are none until the preferences file is read', () => {
    withInspiration({}, 'loading');
    expect(rows()).toEqual([]);
  });

  it('offer Every time I open the app and Once a day, with every open chosen by default', () => {
    const show = rows().find((row) => row.label === 'Show it');
    expect(show?.segmented?.options.map((option) => option.label)).toEqual(['Every time I open the app', 'Once a day']);
    expect(show?.segmented?.value).toBe('every_open');
  });

  it('show the saved choice and save a change without touching the switch', () => {
    withInspiration({ showMode: 'once_a_day' });
    const show = rows().find((row) => row.label === 'Show it');
    expect(show?.segmented?.value).toBe('once_a_day');
    show?.segmented?.onChange('every_open');
    expect(held.saved).toEqual([{ showMode: 'every_open' }]);
  });

  it('ignore a key that is not a choice', () => {
    rows().find((row) => row.label === 'Show it')?.segmented?.onChange('weekly');
    expect(held.saved).toEqual([]);
  });

  it('save the switch', () => {
    rows()[0].switch?.onToggle(false);
    expect(held.saved).toEqual([{ isOn: false }]);
  });

  it('ask the host to open the current quote from See the current quote, with the switch on or off', () => {
    rows().find((row) => row.label === 'See the current quote')?.onPress?.();
    withInspiration({ isOn: false });
    rows().find((row) => row.label === 'See the current quote')?.onPress?.();
    expect(held.requests).toBe(2);
  });

  it('say 12 hours in the Show it hint, and name no day', () => {
    const hints = rows().map((row) => row.hint ?? '');
    expect(hints.join(' ')).toMatch(/12 hours/);
    for (const hint of hints) expect(hint).not.toMatch(/\bday\b|today/i);
  });
});
