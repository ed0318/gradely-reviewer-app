import { isDevBuild, printDevLine } from './devLogLine';

/**
 * Dev-only: one `[action]` line when a user action starts, so it lands above the
 * `[api]` lines it causes:
 *
 *   [action] Send › Check (5 points)
 *
 * What may be said about an action is a name written in code and a few figures:
 * `{ points: 5 }` prints `5 points`, `{ isEmpty: true }` prints `isEmpty`. Anything
 * that is not a finite number or a boolean (an email, a name, a key, a token,
 * question text) is dropped at run time, whatever the caller passed.
 */
export type ActionFacts = Record<string, number | boolean>;

const FACT_NAME = /^[A-Za-z][A-Za-z0-9]{0,30}$/;

function describeFact(name: string, value: unknown): string | null {
  if (!FACT_NAME.test(name)) return null;
  if (value === true) return name;
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  // "1 point", "5 points": the unit is written in the plural.
  const unit = value === 1 && name.endsWith('s') ? name.slice(0, -1) : name;
  return `${Math.round(value * 100) / 100} ${unit}`;
}

/** The facts as a short phrase, or an empty string when there is nothing safe to say. */
export function describeActionFacts(facts: ActionFacts | undefined): string {
  if (!facts) return '';
  return Object.entries(facts)
    .map(([name, value]) => describeFact(name, value))
    .filter((fact): fact is string => fact !== null)
    .join(', ');
}

/** Prints the line for an action. Nothing outside `__DEV__`. */
export function logAction(name: string, facts?: ActionFacts): void {
  if (!isDevBuild()) return;
  const description = describeActionFacts(facts);
  printDevLine('action', description ? `${name} (${description})` : name);
}
