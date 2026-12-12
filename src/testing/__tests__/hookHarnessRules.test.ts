import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { useEffect, useState } = await import('react');

afterEach(() => cleanupHooks());

describe('hook harness: effects and passes', () => {
  it('judges an effect against the deps of the pass that was drawn, not a pass thrown away', () => {
    const runs: string[] = [];
    let pass = 0;
    const hook = renderHook(() => {
      pass += 1;
      const [, setBounce] = useState(0);
      // Pass 2 sets state in its own render (so it is thrown away) with other deps; pass 3 is back to what was committed.
      const dep = pass === 2 ? 'other' : 'same';
      if (pass === 2) setBounce(1);
      useEffect(() => {
        runs.push(dep);
      }, [dep]);
    });
    expect(runs).toEqual(['same']);
    hook.rerender();
    expect(pass).toBe(3);
    expect(runs).toEqual(['same']);
  });

  it('still runs an effect whose deps changed in the drawn pass', () => {
    const runs: string[] = [];
    let dep = 'a';
    const hook = renderHook(() => {
      const shown = dep;
      useEffect(() => {
        runs.push(shown);
      }, [shown]);
    });
    dep = 'b';
    hook.rerender();
    expect(runs).toEqual(['a', 'b']);
  });

  it('throws "Too many re-renders" when a hook sets state on every pass', () => {
    expect(() =>
      renderHook(() => {
        const [count, setCount] = useState(0);
        setCount(count + 1);
      }),
    ).toThrow(/Too many re-renders/);
  });
});
