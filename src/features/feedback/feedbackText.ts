/**
 * Settings → Send feedback: the parts that are not the screen. Pure (no React Native import), so they are tested.
 * The screen hands in what it reads from the phone (`Platform`, expo-constants).
 */

export type FeedbackKind = 'idea' | 'problem' | 'question';

export const FEEDBACK_KINDS: ReadonlyArray<{ key: FeedbackKind; label: string }> = [
  { key: 'idea', label: 'An idea' },
  { key: 'problem', label: 'A problem' },
  { key: 'question', label: 'A question' },
];

/** The heading over the box changes with the kind, so the question asked fits. */
export const FEEDBACK_PROMPTS: Record<FeedbackKind, string> = {
  idea: 'WHAT WOULD HELP?',
  problem: 'WHAT WENT WRONG?',
  question: 'WHAT WOULD YOU LIKE TO KNOW?',
};

/** The most the server takes (reviewer-api `SendFeedbackRequest::MAX_MESSAGE`), and the fewest. */
export const FEEDBACK_MAX = 2000;
export const FEEDBACK_MIN = 3;

/** About 3 MB of picture, as base64 (4/3 the size). The server refuses more than 4.2 million characters, so the screen says so first. */
export const SCREENSHOT_MAX_BASE64 = 4_000_000;

/** What the phone says about itself. Nothing from the student's topics is ever in it. */
export type DeviceDetails = {
  appVersion: string;
  build?: string;
  os: string;
  osVersion?: string;
  model?: string;
};

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const readText = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined);

/**
 * The phone's details from what React Native's `Platform` and expo-constants report. Android names its model;
 * iOS does not without another dependency, so an iPhone is just "iPhone" or "iPad".
 */
export function deviceDetails(input: {
  os: string;
  version: string | number;
  constants: Record<string, unknown>;
  appVersion: string;
  build?: string | number | null;
}): DeviceDetails {
  const { constants } = input;
  const build = input.build != null ? String(input.build) : undefined;
  if (input.os === 'android') {
    const brand = readText(constants.Brand) ?? readText(constants.Manufacturer);
    const model = readText(constants.Model);
    return {
      appVersion: input.appVersion,
      build,
      os: 'Android',
      osVersion: readText(constants.Release) ?? String(input.version),
      // "google Pixel 8" reads oddly; a model that already names its maker is left alone.
      model: model && brand && !model.toLowerCase().startsWith(brand.toLowerCase()) ? `${capitalise(brand)} ${model}` : model,
    };
  }
  if (input.os === 'ios') {
    return {
      appVersion: input.appVersion,
      build,
      os: 'iOS',
      osVersion: readText(constants.osVersion) ?? String(input.version),
      model: constants.interfaceIdiom === 'pad' ? 'iPad' : 'iPhone',
    };
  }
  return { appVersion: input.appVersion, os: input.os, osVersion: String(input.version) };
}

/** "Gradely Reviewer 1.1 (12) · Android 16 · Pixel 8": one line for the email app's body. */
export function deviceLine(device: DeviceDetails): string {
  const app = `Gradely Reviewer ${device.appVersion}${device.build ? ` (${device.build})` : ''}`;
  return [app, [device.os, device.osVersion].filter(Boolean).join(' '), device.model].filter(Boolean).join(' · ');
}

const MAIL_SUBJECT_KIND: Record<FeedbackKind, string> = { idea: 'an idea', problem: 'a problem', question: 'a question' };

/**
 * A new email in the phone's own mail app, for when the Reviewer cannot send: offline, the mail app keeps it in its
 * Outbox and sends it later. What the student wrote and the phone's line are filled in; both can be changed there.
 */
export function feedbackMailto(to: string, kind: FeedbackKind, message: string, device: DeviceDetails): string {
  const subject = `Gradely Reviewer feedback: ${MAIL_SUBJECT_KIND[kind]}`;
  const body = `${message.trim()}\n\n—\n${deviceLine(device)}`;
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** Whether the message is long enough to send (the server wants 3 characters once trimmed). */
export const isFeedbackSendable = (message: string): boolean => message.trim().length >= FEEDBACK_MIN;
