import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isServerLastUnreachable, reportServerAnswered, reportServerUnreachable, subscribeToReconnect } from '../connectivity';

beforeEach(() => reportServerAnswered());

describe('connectivity', () => {
  it('starts as online, and fires only on the change from unreachable to answered', () => {
    const listener = vi.fn();
    const stop = subscribeToReconnect(listener);
    expect(isServerLastUnreachable()).toBe(false);
    reportServerAnswered();
    expect(listener).not.toHaveBeenCalled();
    reportServerUnreachable();
    reportServerUnreachable();
    expect(isServerLastUnreachable()).toBe(true);
    expect(listener).not.toHaveBeenCalled();
    reportServerAnswered();
    reportServerAnswered();
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
    reportServerUnreachable();
    reportServerAnswered();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('a listener that throws does not stop the others or the request', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const next = vi.fn();
    const stopBad = subscribeToReconnect(() => {
      throw new Error('boom');
    });
    const stopNext = subscribeToReconnect(next);
    reportServerUnreachable();
    expect(() => reportServerAnswered()).not.toThrow();
    expect(next).toHaveBeenCalledTimes(1);
    stopBad();
    stopNext();
  });
});
