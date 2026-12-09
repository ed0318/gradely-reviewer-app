import type { MockPlace } from './mockState';

const MAX_LENGTH = 100;
const PLACE_CODE = /^\d{10}$/;

export type MockPlaceCheck = { place: MockPlace; errors?: undefined } | { place?: undefined; errors: Record<string, string[]> };

function checkName(value: unknown, field: 'city' | 'region', errors: Record<string, string[]>): string {
  if (typeof value !== 'string' || value.trim() === '') errors[`place.${field}`] = [`The place.${field} field is required.`];
  else if (value.length > MAX_LENGTH) errors[`place.${field}`] = [`The place.${field} field must not be greater than ${MAX_LENGTH} characters.`];
  return typeof value === 'string' ? value : '';
}

/**
 * `PATCH /me`'s `place`, checked as reviewer-api's `UpdateMeRequest` does: an object, never null or empty;
 * `code` is 10 digits, `city` and `region` are required, `province` may be null (an empty one is stored as null).
 * The list itself is not consulted: the server holds no copy of it.
 */
export function checkMockPlace(value: unknown): MockPlaceCheck {
  const isObject = typeof value === 'object' && value !== null && !Array.isArray(value);
  if (!isObject || Object.keys(value).length === 0) return { errors: { place: ['The place field must be an object with a code, city and region.'] } };
  const fields = value as Record<string, unknown>;
  const errors: Record<string, string[]> = {};

  if (typeof fields.code !== 'string' || !PLACE_CODE.test(fields.code)) errors['place.code'] = ['The place.code field format is invalid.'];
  const city = checkName(fields.city, 'city', errors);
  const region = checkName(fields.region, 'region', errors);

  let province: string | null = null;
  if (fields.province !== null && fields.province !== undefined && fields.province !== '') {
    if (typeof fields.province !== 'string') errors['place.province'] = ['The place.province field must be a string.'];
    else if (fields.province.length > MAX_LENGTH) errors['place.province'] = [`The place.province field must not be greater than ${MAX_LENGTH} characters.`];
    else province = fields.province;
  }

  if (Object.keys(errors).length > 0) return { errors };
  return { place: { code: fields.code as string, city, province, region } };
}
