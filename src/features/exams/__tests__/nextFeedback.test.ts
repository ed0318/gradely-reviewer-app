import { beforeEach, describe, expect, it, vi } from 'vitest';

const native = vi.hoisted(() => ({ os: 'android', vibrate: vi.fn() }));
vi.mock('react-native', () => ({ Platform: { get OS() { return native.os; } }, Vibration: { vibrate: native.vibrate } }));

const { playNextFeedback } = await import('../nextFeedback');

beforeEach(() => {
  native.os = 'android';
  native.vibrate.mockClear();
});

describe('playNextFeedback', () => {
  it('gives a 20 ms pulse on Android', () => {
    playNextFeedback(true);
    expect(native.vibrate).toHaveBeenCalledWith(20);
  });

  it('does nothing on iOS, which would buzz for about 400 ms', () => {
    native.os = 'ios';
    playNextFeedback(true);
    expect(native.vibrate).not.toHaveBeenCalled();
  });

  it('does nothing while the Vibration switch is off', () => {
    playNextFeedback(false);
    expect(native.vibrate).not.toHaveBeenCalled();
  });
});
