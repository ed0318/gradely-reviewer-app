import type { LinkProvider, SignInLink } from '@/api/signInLinks';
import { INITIAL_STATE, patchForOutcome, type ConnectedState } from './connectedSignInsState';
import { LINK_COPY } from './signInLinkCopy';
import { isOfflineFailure, type LinkOutcome } from './signInLinkOutcome';

export type { ConnectedState };

export type ConnectedDeps = {
  fetchLinks: (signal: AbortSignal) => Promise<SignInLink[]>;
  link: (provider: LinkProvider, signal: AbortSignal) => Promise<LinkOutcome>;
  move: (provider: LinkProvider, moveToken: string, signal: AbortSignal) => Promise<LinkOutcome>;
  /** A link whose trip outlived the screen or the app, finished. Null when none is waiting. */
  resume: (signal: AbortSignal) => Promise<LinkOutcome | null>;
};

/**
 * What Connected sign-ins knows, apart from React so it can be tested alone.
 *
 * The list is read once; a link or a move then replaces it from its own answer,
 * with no second read. `attach` is the screen coming on and its return value
 * the screen going: that aborts what is in flight and, from then on, nothing
 * more is stored or announced, so a late answer cannot touch a screen that is
 * gone. Attaching again (the screen came back, or a development re-mount) starts afresh.
 */
export class ConnectedSignInsStore {
  private state: ConnectedState = INITIAL_STATE;
  private listeners = new Set<() => void>();
  private controller: AbortController | null = null;

  constructor(private readonly deps: ConnectedDeps) {}

  getState = (): ConnectedState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  attach = (): (() => void) => {
    const mine = new AbortController();
    this.controller = mine;
    if (this.state !== INITIAL_STATE) {
      this.state = INITIAL_STATE;
      this.listeners.forEach((listener) => listener());
    }
    // One tick later, so a mount that is undone at once (a development re-mount)
    // never starts what it would have to throw away, nor spends a waiting link on it.
    void Promise.resolve().then(() => (mine.signal.aborted ? undefined : this.begin(mine.signal)));
    return () => {
      mine.abort();
      if (this.controller === mine) this.controller = null;
    };
  };

  retry = (): void => {
    if (this.controller) void this.load(this.controller.signal);
  };

  link = (provider: LinkProvider): void => {
    const signal = this.controller?.signal;
    if (!signal || this.state.linking) return;
    this.set({ linking: provider, note: null, dialog: null, move: null });
    this.settle(this.deps.link(provider, signal), signal);
  };

  /** The student said yes to deleting the empty account. */
  confirmMove = (): void => {
    const signal = this.controller?.signal;
    const { move } = this.state;
    if (!signal || !move || this.state.linking) return;
    this.set({ linking: move.provider, move: null });
    this.settle(this.deps.move(move.provider, move.moveToken, signal), signal);
  };

  cancelMove = (): void => this.set({ move: null });

  dismissDialog = (): void => this.set({ dialog: null });

  /** A flow never throws; if one does, the row must not stay stuck on Linking. */
  private settle(work: Promise<LinkOutcome>, signal: AbortSignal): void {
    void work
      .catch((): LinkOutcome => ({ kind: 'notice', title: null, body: LINK_COPY.generic }))
      .then((outcome) => this.apply(outcome, signal));
  }

  private async begin(signal: AbortSignal): Promise<void> {
    try {
      const resumed = await this.deps.resume(signal);
      if (resumed) {
        this.apply(resumed, signal);
        // A link in place is the whole list. Anything else still needs it read.
        if (resumed.kind === 'linked') return;
      }
    } catch (err) {
      console.warn('[reviewer] could not finish the waiting Apple link', err);
    }
    await this.load(signal);
  }

  private async load(signal: AbortSignal): Promise<void> {
    this.set({ status: 'loading' }, signal);
    try {
      const links = await this.deps.fetchLinks(signal);
      this.set({ status: 'ready', links }, signal);
    } catch (err) {
      this.set({ status: isOfflineFailure(err) ? 'offline' : 'error' }, signal);
    }
  }

  private apply(outcome: LinkOutcome, signal: AbortSignal): void {
    this.set(patchForOutcome(outcome), signal);
  }

  /** Stores and announces, unless the screen has gone (or `signal` is not this attach's any more). */
  private set(patch: Partial<ConnectedState>, signal?: AbortSignal): void {
    if (!this.controller || this.controller.signal.aborted) return;
    if (signal && signal !== this.controller.signal) return;
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }
}
