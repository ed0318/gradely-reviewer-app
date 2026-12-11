/** A one-line picture of an answer for the dev log: arrays by length, objects by their fields. */
export function describe(value: unknown, depth = 0): string {
  if (Array.isArray(value)) return `${value.length} rows`;
  if (value === null || value === undefined) return String(value);
  if (typeof value !== 'object') return JSON.stringify(value);
  if (depth > 1) return '{…}';
  const parts = Object.entries(value as Record<string, unknown>).map(([k, v]) => `${k}: ${describe(v, depth + 1)}`);
  const line = `{ ${parts.join(', ')} }`;
  return line.length > 300 ? `${line.slice(0, 300)}…` : line;
}
