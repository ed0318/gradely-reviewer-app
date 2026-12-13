import { describe, expect, it } from 'vitest';
import { ApiError } from '@/api/errors';
import { describeFeedbackFailure, SCREENSHOT_TOO_LARGE_BODY, SCREENSHOT_TOO_LARGE_TITLE } from '../feedbackFailure';

describe('describeFeedbackFailure: a 413 from the server', () => {
  it('says the picture is too large, with the picker\'s own words, not "server busy"', () => {
    // nginx answers 413 with an HTML page, so the client maps it to server_error: the status decides.
    const words = describeFeedbackFailure(new ApiError(413, 'server_error', 'Something went wrong on our side. Please try again.'));
    expect(words.title).toBe(SCREENSHOT_TOO_LARGE_TITLE);
    expect(words.title).toBe('That picture is too large');
    expect(words.body).toBe(`${SCREENSHOT_TOO_LARGE_BODY} What you wrote is still here.`);
    expect(words.body).not.toMatch(/busy/i);
  });
});
