import { describe, expect, it } from 'vitest';
import { ApiError, OfflineError, RequestCancelledError } from '@/api/errors';
import { compareVersions, isBelowMinimumVersion } from '@/lib/appVersionCompare';
import { buildFullName, buildGreeting, buildInitials } from '@/lib/personName';
import { describeAccountError } from '../describeAccountError';
import { describeMissingSetupFields } from '../describeMissingSetupFields';
import { decidePhoneOwner } from '../phoneOwner';
import { manilaEpoch } from '@/lib/manilaDay';

describe('phone owner', () => {
  it('lets the first account own an empty phone', () => {
    expect(decidePhoneOwner({ signedInAccountId: 'b', localOwnerAccountId: null, hasLocalData: false })).toEqual({ kind: 'owner' });
  });

  it('lets the owner back in', () => {
    expect(decidePhoneOwner({ signedInAccountId: 'a', localOwnerAccountId: 'a', hasLocalData: true })).toEqual({ kind: 'owner' });
  });

  it("sends a second account on a used phone to the hand-over, always", () => {
    expect(decidePhoneOwner({ signedInAccountId: 'b', localOwnerAccountId: 'a', hasLocalData: true })).toEqual({ kind: 'handover', ownerAccountId: 'a' });
  });

  it('lets a second account take a phone the owner left empty', () => {
    expect(decidePhoneOwner({ signedInAccountId: 'b', localOwnerAccountId: 'a', hasLocalData: false })).toEqual({ kind: 'owner' });
  });
});

describe('app version', () => {
  it('compares part by part as numbers', () => {
    expect(compareVersions('1.10', '1.9')).toBe(1);
    expect(compareVersions('1.0', '1.0.0')).toBe(0);
    expect(compareVersions('1.2.3', '1.3')).toBe(-1);
  });

  it('blocks only below the minimum, and never on a bad value', () => {
    expect(isBelowMinimumVersion('1.0', '1.1')).toBe(true);
    expect(isBelowMinimumVersion('1.1', '1.1')).toBe(false);
    expect(isBelowMinimumVersion('1.0', 'garbage')).toBe(false);
  });
});

describe('names', () => {
  it('makes initials, full names and greetings', () => {
    expect(buildInitials('ana', 'Reyes')).toBe('AR');
    expect(buildInitials('', '')).toBe('?');
    expect(buildFullName(' Ana ', 'Reyes ')).toBe('Ana Reyes');
    expect(buildGreeting(new Date(manilaEpoch(2026, 11, 24, 9)))).toBe('Good morning');
    expect(buildGreeting(new Date(manilaEpoch(2026, 11, 24, 13)))).toBe('Good afternoon');
    expect(buildGreeting(new Date(manilaEpoch(2026, 11, 24, 19)))).toBe('Good evening');
  });

  it('switches greeting exactly at 12:00 and 18:00 on Manila’s clock, midnight being morning', () => {
    const at = (hour: number, minute = 0, second = 0, ms = 0) => buildGreeting(new Date(manilaEpoch(2026, 12, 8, hour, minute) + second * 1000 + ms));
    expect(at(0, 0)).toBe('Good morning');
    expect(at(11, 59, 59, 999)).toBe('Good morning');
    expect(at(12, 0)).toBe('Good afternoon');
    expect(at(17, 59, 59, 999)).toBe('Good afternoon');
    expect(at(18, 0)).toBe('Good evening');
    expect(at(23, 59, 59, 999)).toBe('Good evening');
  });

  it('is the whole Home title: no trailing comma and no name to follow', () => {
    for (const hour of [6, 14, 21]) expect(buildGreeting(new Date(manilaEpoch(2026, 12, 8, hour)))).toMatch(/^Good (morning|afternoon|evening)$/);
  });
});

describe('account error messages', () => {
  it('speaks to the person by code, and says nothing for a cancel', () => {
    expect(describeAccountError(new ApiError(401, 'invalid_credentials', 'x'))).toBe('That email or password is not right.');
    expect(describeAccountError(new ApiError(422, 'validation_failed', 'x', { email: ['Use a real email.'] }))).toBe('Use a real email.');
    expect(describeAccountError(new ApiError(500, 'server_error', 'The server said so.'))).toBe('The server said so.');
    expect(describeAccountError(new OfflineError(), 'Offline here.')).toBe('Offline here.');
    expect(describeAccountError(new RequestCancelledError())).toBeNull();
  });
});

describe('the city error', () => {
  const refused = new ApiError(422, 'validation_failed', 'The place.code field format is invalid.', { 'place.code': ['The place.code field format is invalid.'] });

  it('says to pick the city again, and where to go in setup', () => {
    expect(describeAccountError(refused)).toBe('That city could not be saved. Go back to step 1 and pick it again.');
    expect(describeAccountError(refused, undefined, 'That city could not be saved. Pick it again.')).toBe('That city could not be saved. Pick it again.');
  });

  it('leaves other validation errors as they were', () => {
    expect(describeAccountError(new ApiError(422, 'validation_failed', 'x', { first_name: ['Required.'] }))).toBe('Required.');
  });

  it('asks for the connection when setup is offline, naming the city', () => {
    const offline = 'Finishing setup needs a connection to save your name and city. Your answers are kept. Connect and try again.';
    expect(describeAccountError(new OfflineError(), offline)).toBe(offline);
  });
});

describe('what setup still needs', () => {
  it('names the empty fields in order, and nothing once all three are set', () => {
    expect(describeMissingSetupFields({ firstName: '', lastName: '', placeCode: null })).toBe('Still needed: first name, last name and city.');
    expect(describeMissingSetupFields({ firstName: 'Ana', lastName: ' ', placeCode: null })).toBe('Still needed: last name and city.');
    expect(describeMissingSetupFields({ firstName: 'Ana', lastName: 'Reyes', placeCode: null })).toBe('Still needed: city.');
    expect(describeMissingSetupFields({ firstName: ' ', lastName: 'Reyes', placeCode: '1381600000' })).toBe('Still needed: first name.');
    expect(describeMissingSetupFields({ firstName: 'Ana', lastName: 'Reyes', placeCode: '1381600000' })).toBeNull();
  });
});

describe('password rules', async () => {
  const { listPasswordRules, looksLikeEmail, meetsPasswordRules } = await import('../passwordRules');

  it('asks for 8 to 72 characters, and a matching confirmation when there is one', () => {
    expect(meetsPasswordRules('short')).toBe(false);
    expect(meetsPasswordRules('long enough')).toBe(true);
    expect(meetsPasswordRules('x'.repeat(73))).toBe(false);
    expect(listPasswordRules('long enough', 'long enougH').map((rule) => rule.isMet)).toEqual([true, false]);
    expect(meetsPasswordRules('long enough', 'long enough')).toBe(true);
  });

  it('spots an obviously wrong email', () => {
    expect(looksLikeEmail(' ana@example.com ')).toBe(true);
    expect(looksLikeEmail('ana@example')).toBe(false);
  });
});
