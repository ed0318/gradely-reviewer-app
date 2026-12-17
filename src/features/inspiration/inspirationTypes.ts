/** One quote of the daily inspiration. */
export type InspirationEntry = { id: string; text: string; author: string | null };

/** What counts as opening the app: a cold launch, a sign-in, or a return from the background. */
export type OpenKind = 'cold_launch' | 'sign_in' | 'resume';

export type InspirationOpen = { kind: OpenKind; awayMs: number };
