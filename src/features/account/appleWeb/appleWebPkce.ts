import { sha256 } from '@noble/hashes/sha2.js';

/**
 * The secret only this phone holds while Apple's page is open.
 *
 * Another app on an Android phone can register the same `gradely-reviewer://` link and
 * catch where Apple's page sends the teacher back to. What it catches is a
 * one-time code, and the server hands the session over only to whoever shows
 * the verifier this phone made before the browser opened. The server keeps the
 * challenge (the verifier's SHA-256), never the verifier.
 */

const BASE64URL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** Base64url without padding, as the API reads it. */
export function base64UrlEncode(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const chunk = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += BASE64URL[(chunk >> 18) & 63] + BASE64URL[(chunk >> 12) & 63];
    if (i + 1 < bytes.length) out += BASE64URL[(chunk >> 6) & 63];
    if (i + 2 < bytes.length) out += BASE64URL[chunk & 63];
  }
  return out;
}

/** 32 random bytes as 43 base64url characters, the length the API asks for. */
export function newCodeVerifier(randomBytes: (count: number) => Uint8Array): string {
  return base64UrlEncode(randomBytes(32));
}

/** S256: base64url of the SHA-256 of the verifier's ASCII text. Always 43 characters. */
export function codeChallengeFor(verifier: string): string {
  const ascii = Uint8Array.from(verifier, (ch) => ch.charCodeAt(0) & 0x7f);
  return base64UrlEncode(sha256(ascii));
}
