/**
 * The one clock the app judges time by: the server's, from a phone whose own
 * clock may be wrong or deliberately changed.
 *
 * Every answer from the API carries a `Date` header. That moment is paired
 * with a monotonic reading (`performance.now()`, which changing the phone's
 * date does not touch) and called the anchor, along with the skew the phone's
 * clock had against the server's at that moment.
 *
 * `serverNow()` is the later of two readings:
 *   - the anchor plus the monotonic time since, which a clock set back cannot
 *     pull behind; and
 *   - the phone's clock less the skew at the anchor, which keeps time moving
 *     when the monotonic clock stops. On Android it can stop while the phone
 *     sleeps, and an app left in the background overnight would otherwise wake
 *     hours slow.
 * So the phone's clock may carry time forward, never back. Setting it forward
 * only moves the app's time on for the person who did it — until the next answer
 * from the API says what the time really is — and setting it back gains nothing.
 *
 * With no answer yet in this launch (offline after the app was closed or the
 * phone restarted) the anchor is a guess: the phone's clock less the skew kept
 * from the last answer (a phone that runs an hour fast still rings on the
 * server's time), and never earlier than the floor, the latest trusted time
 * kept on the phone (`clockKeeper.ts`). The first answer from the API replaces
 * the guess with the truth.
 *
 * What is kept on the phone only ever comes from the API: the floor counts on
 * from an answer by the monotonic clock alone, and the skew and the phone's
 * own reading are those of the last answer. A clock changed offline — a wrong
 * AM or PM, put right again — is never kept as the phone's normal.
 *
 * Local notifications ring on the phone's own clock, so `phoneTimeFor` turns a
 * server instant into the phone's reading of it, and listeners hear when that
 * difference (the skew) moves.
 *
 * Calendar days and wall-clock times are always the server's zone, Asia/Manila
 * (`manilaDay.ts`), never the phone's.
 */

/** Smaller differences than this are the network, not the clock. */
const NOISE_MS = 30_000;

/** An answer this far behind what is already known is a cached one, not a correction. */
const STALE_ANSWER_MS = 5 * 60 * 1000;

/** A skew further out than this is not an honest clock, and is not trusted to still hold. */
const MAX_SAVED_SKEW_MS = 7 * 24 * 60 * 60 * 1000;

/** A reading that only counts forward. Falls back to the phone's clock where a runtime has none. */
const mono = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/**
 * Milliseconds on a clock that only counts forward and that changing the phone's
 * date does not touch. For a duration inside one run (an exam countdown, a
 * wait): never for a moment that is shown, kept or compared across runs.
 */
export const monotonicNow = mono;

/** A server instant, the monotonic reading it was true at, and the phone's skew then (phone minus server). */
type Anchor = { serverMs: number; monoMs: number; skew: number };

/** A trusted instant and the monotonic reading it was true at; it counts on from there. */
type Counted = { ms: number; monoMs: number };

let anchor: Anchor | null = null;
/** An answer from the API has anchored this launch, rather than a guess. */
let anchoredByServer = false;
/** Trusted time that counts on by the monotonic clock alone: the kept floor, or the last answer. */
let trusted: Counted | null = null;
/** The kept record was read back this launch. */
let recordRestored = false;
/** The floor as it was kept, for telling a cached first answer from a real one. */
let keptFloorMs = 0;
/** The skew in the kept record. Used only until an answer lands. */
let savedSkewMs = 0;
/** The phone's own clock at the last answer, as kept. */
let savedPhoneAt: number | null = null;
/** The phone's own clock at the last answer this launch. */
let answeredPhoneAt: number | null = null;
/** The monotonic reading at the last answer this launch. */
let answeredMono: number | null = null;
/** The skew last told to listeners, or the starting one. */
let toldSkew = 0;

type SkewListener = (skew: number) => void;
const skewListeners = new Set<SkewListener>();
const anchorListeners = new Set<() => void>();

/** Told when the skew moves by more than the noise: a clock was changed, or first measured. */
export function onSkewChanged(listener: SkewListener): () => void {
  skewListeners.add(listener);
  return () => skewListeners.delete(listener);
}

/** Told each time an answer from the API sets the anchor. */
export function onServerAnchored(listener: () => void): () => void {
  anchorListeners.add(listener);
  return () => anchorListeners.delete(listener);
}

const countedFrom = (from: Counted | null): number => (from ? from.ms + (mono() - from.monoMs) : 0);
const trustedNowMs = (): number => countedFrom(trusted);

/** The anchor, made from the phone's clock and the kept record when no answer has made one. */
function currentAnchor(): Anchor {
  anchor ??= { serverMs: Math.max(Date.now() - savedSkewMs, trustedNowMs()), monoMs: mono(), skew: savedSkewMs };
  return anchor;
}

/** The anchor counted on by the monotonic clock alone. */
function countedNow(): number {
  const a = currentAnchor();
  return a.serverMs + (mono() - a.monoMs);
}

/** The server's time now, whole ms (the monotonic reading carries fractions; every stored time is an integer). */
export function serverNow(): number {
  return Math.floor(Math.max(countedNow(), Date.now() - currentAnchor().skew));
}

/** How long ago an answer from the API last set the clock this launch, ms; Infinity when none has. */
export function msSinceServerAnswered(): number {
  return answeredMono === null ? Infinity : mono() - answeredMono;
}

/** Phone clock minus server clock, ms. Positive: the phone runs ahead. */
export function clockSkew(): number {
  return Math.round(Date.now() - serverNow());
}

/**
 * When the phone's own clock will read a real instant. Android rings an alarm
 * when the phone's clock reaches its time, and iOS counts from the phone's
 * clock at scheduling, so a reminder is handed over at this time to ring at
 * the real one.
 */
export function phoneTimeFor(serverMs: number): number {
  return serverMs + clockSkew();
}

/**
 * Puts back what was kept on the phone, at launch: the floor, the skew and the
 * phone's own clock at the last answer. The guess made before it arrived
 * starts over from it. Once, and not after an answer has landed. Not a change:
 * nothing is told.
 */
export function restoreClockRecord(record: { floor: number; skew: number; phoneAt: number | null }): void {
  if (anchoredByServer || recordRestored) return;
  recordRestored = true;
  if (Number.isFinite(record.floor)) {
    keptFloorMs = record.floor;
    if (record.floor > trustedNowMs()) trusted = { ms: record.floor, monoMs: mono() };
  }
  if (Number.isFinite(record.skew) && Math.abs(record.skew) <= MAX_SAVED_SKEW_MS) savedSkewMs = Math.round(record.skew);
  if (record.phoneAt != null && Number.isFinite(record.phoneAt)) savedPhoneAt = record.phoneAt;
  anchor = null;
}

/**
 * Anchors the clock on one answer. `sentMono` and `receivedMono` are the
 * monotonic readings either side of the request; the server's time is taken as
 * the middle of them, and its `Date` header (whole seconds) as the middle of
 * its second.
 *
 * Returns the new skew when it moved by more than the noise, else null.
 */
export function noteServerDate(header: string | null | undefined, sentMono: number, receivedMono: number): number | null {
  if (!header) return null;
  const parsed = Date.parse(header);
  if (!Number.isFinite(parsed)) return null;
  const serverMs = parsed + 500;
  // A cached answer carries the date it was first given. What is already known
  // from the server cannot be minutes ahead of the server, so one that old is
  // not the server speaking now. Before any answer this launch, "known" is the
  // floor kept from the last one.
  const known = anchoredByServer ? countedNow() : keptFloorMs;
  if (known > 0 && serverMs < known - STALE_ANSWER_MS) return null;

  const monoMs = (sentMono + receivedMono) / 2;
  const phoneAtAnchor = Date.now() - (mono() - monoMs);
  anchor = { serverMs, monoMs, skew: phoneAtAnchor - serverMs };
  anchoredByServer = true;
  trusted = { ms: serverMs, monoMs };
  answeredPhoneAt = phoneAtAnchor;
  answeredMono = monoMs;
  const moved = checkPhoneClock();
  for (const listener of anchorListeners) listener();
  return moved;
}

/**
 * Compares the phone's clock with the server's again, for the moments it can
 * have been changed without a request to show it. Returns the skew when it
 * moved by more than the noise since last told, and tells the listeners.
 */
export function checkPhoneClock(): number | null {
  const skew = clockSkew();
  if (Math.abs(skew - toldSkew) <= NOISE_MS) return null;
  toldSkew = skew;
  for (const listener of skewListeners) listener(skew);
  return skew;
}

/**
 * What to keep on the phone, or null when there is nothing trustworthy yet.
 * The floor is the last trusted time counted on by the monotonic clock alone;
 * the skew and the phone's own clock are those of the last answer, kept as they
 * were while no answer has come this launch.
 */
export function clockToKeep(): { floor: number; skew: number; phoneAt: number | null } | null {
  if (!trusted) return null;
  return {
    floor: Math.floor(trustedNowMs()),
    skew: anchoredByServer && anchor ? anchor.skew : savedSkewMs,
    phoneAt: anchoredByServer ? answeredPhoneAt : savedPhoneAt,
  };
}

/** Starts the clock afresh, as at the launch of the app. For tests. */
export function resetServerClock(): void {
  anchor = null;
  anchoredByServer = false;
  trusted = null;
  recordRestored = false;
  keptFloorMs = 0;
  savedSkewMs = 0;
  savedPhoneAt = null;
  answeredPhoneAt = null;
  answeredMono = null;
  toldSkew = 0;
  skewListeners.clear();
  anchorListeners.clear();
}
