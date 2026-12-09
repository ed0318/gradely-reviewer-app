/**
 * What the Who step still needs, for the disabled Next button to say aloud:
 * "Still needed: last name and city." Null when nothing is missing.
 */
export function describeMissingSetupFields(fields: { firstName: string; lastName: string; placeCode: string | null }): string | null {
  const missing: string[] = [];
  if (fields.firstName.trim() === '') missing.push('first name');
  if (fields.lastName.trim() === '') missing.push('last name');
  if (!fields.placeCode) missing.push('city');
  if (missing.length === 0) return null;
  const list = missing.length === 1 ? missing[0] : `${missing.slice(0, -1).join(', ')} and ${missing[missing.length - 1]}`;
  return `Still needed: ${list}.`;
}
