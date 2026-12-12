/**
 * Test-only: a small stand-in for React's hook runtime, so hooks and function
 * components run in Vitest on Node (no renderer is installed). A test routes
 * React's hooks here before importing the code under test:
 *
 *   vi.mock('react', async (importOriginal) => ({
 *     ...(await importOriginal<typeof import('react')>()),
 *     ...(await import('@/testing/hookHarness')).harnessHooks,
 *   }));
 *
 * Kept from React: a setter skips an equal value, effects run after each render
 * in order and run again (cleanup first) when a dependency changes, a focus
 * effect runs on focus and cleans up on blur, and unmount runs every cleanup.
 * A set on an unmounted hook is counted in `setsAfterUnmount` instead of being
 * dropped, so a test can show none happen. Not kept: concurrency, batching and
 * context (mock the provider's hook instead). App code never imports this.
 */

type Deps = readonly unknown[] | undefined;
type Cleanup = void | (() => void);

type StateSlot = { kind: 'state'; value: unknown; set: (next: unknown) => void };
type RefSlot = { kind: 'ref'; ref: { current: unknown } };
type MemoSlot = { kind: 'memo'; deps: Deps; value: unknown };
/** `committedDeps` are the deps of the last pass whose effects ran (the one React drew); a thrown-away pass never changes them. */
type EffectSlot = { kind: 'effect'; hasRun: boolean; committedDeps: Deps; pendingDeps: Deps; cleanup: Cleanup; run: (() => Cleanup) | null };
type Slot = StateSlot | RefSlot | MemoSlot | EffectSlot;

function hasChanged(previous: Deps, next: Deps): boolean {
  if (previous === undefined || next === undefined) return true;
  if (previous.length !== next.length) return true;
  return previous.some((value, index) => !Object.is(value, next[index]));
}

/** React stops a component that keeps setting state in its own render after this many passes. */
const MAX_PASSES = 25;

class HookInstance {
  private slots: Slot[] = [];
  private index = 0;
  private isRendering = false;
  private needsRender = false;
  private isRunningHook = false;
  private isPassDiscarded = false;
  isMounted = true;
  isFocused = true;
  renderCount = 0;
  setsAfterUnmount = 0;
  result: unknown;

  constructor(private readonly hook: () => unknown) {}

  claim<S extends Slot>(create: () => S): S {
    let slot = this.slots[this.index] as S | undefined;
    if (!slot) {
      slot = create();
      this.slots[this.index] = slot;
    }
    this.index += 1;
    return slot;
  }

  render(): void {
    if (this.isRendering) {
      this.needsRender = true;
      if (this.isRunningHook) this.isPassDiscarded = true;
      return;
    }
    this.isRendering = true;
    let passes = 0;
    try {
      do {
        passes += 1;
        if (passes > MAX_PASSES) throw new Error('Too many re-renders. The hook sets state on every pass.');
        this.needsRender = false;
        const previous = active;
        active = this;
        this.index = 0;
        this.isPassDiscarded = false;
        this.isRunningHook = true;
        try {
          this.result = this.hook();
        } finally {
          active = previous;
          this.isRunningHook = false;
        }
        // React throws away a pass that set state in its own render and runs the component again at once:
        // the discarded pass is never drawn and none of its effects run.
        if (this.isPassDiscarded) continue;
        this.renderCount += 1;
        this.runEffects();
      } while (this.needsRender && this.isMounted);
    } finally {
      this.isRendering = false;
    }
  }

  requestRender(): void {
    if (!this.isMounted) {
      this.setsAfterUnmount += 1;
      return;
    }
    this.render();
  }

  unmount(): void {
    if (!this.isMounted) return;
    this.isMounted = false;
    for (const slot of this.slots) {
      if (slot.kind !== 'effect' || typeof slot.cleanup !== 'function') continue;
      const cleanup = slot.cleanup;
      slot.cleanup = undefined;
      cleanup();
    }
  }

  private runEffects(): void {
    for (const slot of this.slots) {
      if (slot.kind !== 'effect' || !slot.run) continue;
      const run = slot.run;
      slot.run = null;
      slot.committedDeps = slot.pendingDeps;
      slot.hasRun = true;
      if (typeof slot.cleanup === 'function') slot.cleanup();
      slot.cleanup = run();
      if (!this.isMounted) return;
    }
  }
}

let active: HookInstance | null = null;
let nextId = 0;
const mountedInstances = new Set<HookInstance>();

/** Unmounts every hook a test left mounted, so its listeners and timers never reach the next test. Call in `afterEach`. */
export function cleanupHooks(): void {
  for (const instance of mountedInstances) instance.unmount();
  mountedInstances.clear();
}

function current(): HookInstance {
  if (!active) throw new Error('A hook was called outside renderHook().');
  return active;
}

type SetStateAction<T> = T | ((previous: T) => T);

function useState<T>(initial: T | (() => T)): [T, (next: SetStateAction<T>) => void] {
  const instance = current();
  const slot = instance.claim<StateSlot>(() => {
    const created: StateSlot = {
      kind: 'state',
      value: typeof initial === 'function' ? (initial as () => T)() : initial,
      set: () => undefined,
    };
    created.set = (next: unknown) => {
      if (!instance.isMounted) {
        instance.setsAfterUnmount += 1;
        return;
      }
      const value = typeof next === 'function' ? (next as (previous: unknown) => unknown)(created.value) : next;
      if (Object.is(value, created.value)) return;
      created.value = value;
      instance.requestRender();
    };
    return created;
  });
  return [slot.value as T, slot.set as (next: SetStateAction<T>) => void];
}

function useRef<T>(initial: T): { current: T } {
  return current().claim<RefSlot>(() => ({ kind: 'ref', ref: { current: initial } })).ref as { current: T };
}

function useMemo<T>(create: () => T, deps: Deps): T {
  const slot = current().claim<MemoSlot>(() => ({ kind: 'memo', deps: undefined, value: undefined }));
  if (slot.deps === undefined || hasChanged(slot.deps, deps)) {
    slot.value = create();
    slot.deps = deps ?? [];
  }
  return slot.value as T;
}

function useCallback<T extends (...args: never[]) => unknown>(callback: T, deps: Deps): T {
  return useMemo(() => callback, deps);
}

function useEffect(effect: () => Cleanup, deps?: Deps): void {
  const slot = current().claim<EffectSlot>(() => ({ kind: 'effect', hasRun: false, committedDeps: undefined, pendingDeps: undefined, cleanup: undefined, run: null }));
  // Judged against the deps the last drawn pass committed, so a pass that was thrown away leaves nothing behind: its
  // effect is replaced by the next pass's, or dropped if that pass is back to what was committed.
  if (!slot.hasRun || deps === undefined || hasChanged(slot.committedDeps, deps)) {
    slot.run = effect;
    slot.pendingDeps = deps;
  } else {
    slot.run = null;
  }
}

function useReducer<S, A>(reducer: (state: S, action: A) => S, initialArg: unknown, init?: (arg: unknown) => S): [S, (action: A) => void] {
  const [state, setState] = useState<S>(() => (init ? init(initialArg) : (initialArg as S)));
  const reducerRef = useRef(reducer);
  reducerRef.current = reducer;
  const dispatch = useMemo(() => (action: A) => setState((previous) => reducerRef.current(previous, action)), [setState]);
  return [state, dispatch];
}

function useSyncExternalStore<T>(subscribe: (listener: () => void) => () => void, getSnapshot: () => T): T {
  const instance = current();
  useEffect(() => subscribe(() => instance.requestRender()), [subscribe]);
  return getSnapshot();
}

function useId(): string {
  return useMemo(() => `id-${(nextId += 1)}`, []);
}

function useContext(): never {
  throw new Error('useContext is not supported by the hook harness: mock the provider hook instead.');
}

/** expo-router's `useFocusEffect`: runs while the screen is focused, cleans up on blur and when the callback changes. */
export function useFocusEffect(effect: () => Cleanup): void {
  const instance = current();
  useEffect(() => (instance.isFocused ? effect() : undefined), [effect, instance.isFocused]);
}

/** expo-router's `useIsFocused`: whether this screen is in front. `focus()` and `blur()` flip it and render again. */
export function useIsFocused(): boolean {
  return current().isFocused;
}

/** What a test spreads over the real `react` module. */
export const harnessHooks = {
  useState,
  useRef,
  useMemo,
  useCallback,
  useEffect,
  useLayoutEffect: useEffect,
  useInsertionEffect: useEffect,
  useReducer,
  useSyncExternalStore,
  useId,
  useContext,
};

export type RenderedHook<R> = {
  /** What the latest render returned. */
  readonly result: R;
  readonly renderCount: number;
  /** State setters called after unmount: a leak the screens promise never happens. */
  readonly setsAfterUnmount: number;
  rerender: () => void;
  unmount: () => void;
  /** The screen loses focus (another route on top, or a tab switch). */
  blur: () => void;
  /** The screen comes back to the front. */
  focus: () => void;
};

/** Mounts `hook` (or a function component called as a function) and runs its effects. */
export function renderHook<R>(hook: () => R): RenderedHook<R> {
  const instance = new HookInstance(hook);
  mountedInstances.add(instance);
  instance.render();
  return {
    get result() {
      return instance.result as R;
    },
    get renderCount() {
      return instance.renderCount;
    },
    get setsAfterUnmount() {
      return instance.setsAfterUnmount;
    },
    rerender: () => instance.render(),
    unmount: () => instance.unmount(),
    blur: () => {
      instance.isFocused = false;
      instance.render();
    },
    focus: () => {
      instance.isFocused = true;
      instance.render();
    },
  };
}

/** Lets pending promise callbacks run. Works under fake timers, which do not fake microtasks. */
export async function settle(rounds = 20): Promise<void> {
  for (let round = 0; round < rounds; round += 1) await Promise.resolve();
}

/** A promise a test resolves or rejects by hand, to hold a request open. */
export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}
