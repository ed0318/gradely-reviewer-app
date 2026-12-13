import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
const requestResult = vi.fn();
vi.mock('../client', () => ({ requestResult: (...args: unknown[]) => requestResult(...args) }));

const { fetchAdStatus } = await import('../pointAds');

const PAYLOAD = {
  enabled: true,
  reason: null,
  units_per_ad: 2,
  ads_per_window: 10,
  window_hours: 12,
  ads_left: 10,
  next_slot_at: null,
  can_watch: true,
  balance_units: 568,
  sendable_units: 568,
};

beforeEach(() => vi.clearAllMocks());

describe('the ad bonus in the ad status', () => {
  it('reads the bonus with the server\'s period, and sends the platform', async () => {
    requestResult.mockResolvedValue({ ...PAYLOAD, bonus: { ads_required: 100, bonus_units: 20, period_hours: 120, ads_counted: 37 } });
    expect((await fetchAdStatus()).bonus).toEqual({ adsRequired: 100, bonusUnits: 20, periodHours: 120, adsCounted: 37 });
    expect(requestResult).toHaveBeenCalledWith('/points/ads/status', expect.objectContaining({ query: { platform: expect.stringMatching(/^(android|ios)$/) } }));
  });

  it('treats a bonus with no period as off: no guessed 5 days, and no other name is read', async () => {
    requestResult.mockResolvedValue({ ...PAYLOAD, bonus: { ads_required: 100, bonus_units: 20, window_hours: 120, ads_counted: 37 } });
    expect((await fetchAdStatus()).bonus).toBeNull();
  });

  it('has no bonus when the server sends none or null', async () => {
    requestResult.mockResolvedValue(PAYLOAD);
    expect((await fetchAdStatus()).bonus).toBeNull();
    requestResult.mockResolvedValue({ ...PAYLOAD, bonus: null });
    expect((await fetchAdStatus()).bonus).toBeNull();
  });
});
