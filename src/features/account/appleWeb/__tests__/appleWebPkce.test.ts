import { describe, expect, it } from 'vitest';
import { base64UrlEncode, codeChallengeFor, newCodeVerifier } from '../appleWebPkce';

describe('base64UrlEncode', () => {
  it('matches Buffer for every length remainder, with no padding', () => {
    for (const length of [0, 1, 2, 3, 4, 5, 31, 32, 33]) {
      const bytes = Uint8Array.from({ length }, (_, i) => (i * 37 + 250) % 256);
      const expected = Buffer.from(bytes).toString('base64url');
      expect(base64UrlEncode(bytes)).toBe(expected);
    }
  });

  it('uses the URL-safe alphabet', () => {
    expect(base64UrlEncode(Uint8Array.from([0xfb, 0xff, 0xfe]))).toBe('-__-');
  });
});

describe('newCodeVerifier', () => {
  it('is 43 URL-safe characters from 32 random bytes', () => {
    let asked = 0;
    const verifier = newCodeVerifier((count) => {
      asked = count;
      return Uint8Array.from({ length: count }, (_, i) => i * 8);
    });

    expect(asked).toBe(32);
    expect(verifier).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('differs when the bytes differ', () => {
    const a = newCodeVerifier((n) => new Uint8Array(n).fill(1));
    const b = newCodeVerifier((n) => new Uint8Array(n).fill(2));
    expect(a).not.toBe(b);
  });
});

describe('codeChallengeFor', () => {
  it('is the RFC 7636 S256 example', () => {
    expect(codeChallengeFor('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
  });

  it('is 43 characters, the length the API checks', () => {
    const verifier = newCodeVerifier((n) => new Uint8Array(n).fill(9));
    expect(codeChallengeFor(verifier)).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });
});
