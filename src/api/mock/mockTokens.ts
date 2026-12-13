import { sha256 } from '@noble/hashes/sha2.js';
import { encodeBase64 } from '@/lib/base64';
import type { MockContext } from './mockServer';

/** 43 URL-safe characters: the form of the server's states, handoffs, nonces and move tokens, and of a code challenge. */
export const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export const toBase64Url = (bytes: Uint8Array) => encodeBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export const newMockToken = (context: MockContext) => toBase64Url(sha256(new TextEncoder().encode(context.createId())));

/** Whether the verifier is the secret the challenge was made from (S256), as the server checks a handoff. */
export function verifierMatchesChallenge(verifier: string, challenge: string): boolean {
  return toBase64Url(sha256(Uint8Array.from(verifier, (character) => character.charCodeAt(0) & 0x7f))) === challenge;
}
