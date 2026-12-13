import { ApiError } from '@/api/errors';

/** What the "Not sent yet" alert says. The message stays on the screen, so every body says so. */
export type FeedbackFailureWords = { title: string; body: string };

const TITLE = 'Not sent yet';

/** The picture-too-large words: the screenshot picker's own alert and a 413 from the server say the same thing. */
export const SCREENSHOT_TOO_LARGE_TITLE = 'That picture is too large';
export const SCREENSHOT_TOO_LARGE_BODY = 'Choose a screenshot, not a camera photo.';

/**
 * Words for a send the server refused or could not take. Offline is handled by the screen, not here.
 * 413: the server's body limit (nginx answers it with a page, not JSON), so the screenshot is too big. 429: ten an hour from one account. 422: its own message for the field, when it sent one. Anything else (503,
 * a server error) is "busy": the mail could not be queued, so sending again in a moment is right.
 */
export function describeFeedbackFailure(error: unknown): FeedbackFailureWords {
  if (error instanceof ApiError && error.status === 413) {
    return { title: SCREENSHOT_TOO_LARGE_TITLE, body: `${SCREENSHOT_TOO_LARGE_BODY} What you wrote is still here.` };
  }
  if (error instanceof ApiError && (error.status === 429 || error.code === 'too_many_requests')) {
    return { title: TITLE, body: 'You have sent several messages in the last hour. What you wrote is still here. Try again later.' };
  }
  if (error instanceof ApiError && error.code === 'validation_failed') {
    const fieldMessage = error.fieldErrors ? Object.values(error.fieldErrors).flat()[0] : undefined;
    return { title: TITLE, body: fieldMessage ?? 'We could not accept that message. Check it and try again.' };
  }
  return { title: TITLE, body: 'Our server is busy. What you wrote is still here. Try again in a moment.' };
}
