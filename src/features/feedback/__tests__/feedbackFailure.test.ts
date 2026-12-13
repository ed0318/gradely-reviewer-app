import { describe, expect, it } from 'vitest';
import { ApiError } from '@/api/errors';
import { describeFeedbackFailure } from '../feedbackFailure';

describe('describeFeedbackFailure', () => {
  it('says the hourly limit was reached on a 429, and that the text is still there', () => {
    expect(describeFeedbackFailure(new ApiError(429, 'too_many_requests', 'Slow down.', null, 120))).toEqual({
      title: 'Not sent yet',
      body: 'You have sent several messages in the last hour. What you wrote is still here. Try again later.',
    });
  });

  it("shows the server's own message for the field on a 422, and a general one when it sent none", () => {
    const withField = new ApiError(422, 'validation_failed', 'Invalid.', { screenshot: ['That screenshot is too large. Choose a smaller one.'] });
    expect(describeFeedbackFailure(withField).body).toBe('That screenshot is too large. Choose a smaller one.');
    expect(describeFeedbackFailure(new ApiError(422, 'validation_failed', 'Invalid.', null)).body).toBe('We could not accept that message. Check it and try again.');
  });

  it('calls a 503 or any other refusal "busy", and keeps the title', () => {
    for (const error of [new ApiError(503, 'service_unavailable', 'Down.'), new ApiError(500, 'server_error', 'Oops.'), new Error('boom')]) {
      expect(describeFeedbackFailure(error)).toEqual({ title: 'Not sent yet', body: 'Our server is busy. What you wrote is still here. Try again in a moment.' });
    }
  });
});
