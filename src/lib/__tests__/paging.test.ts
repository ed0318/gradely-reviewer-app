import { describe, expect, it } from 'vitest';
import { describePageStep } from '../paging';

describe('describePageStep', () => {
  it('names the page each pager button goes to', () => {
    expect(describePageStep('next', { pageIndex: 0, pageCount: 5 })).toBe('Next page, page 2 of 5');
    expect(describePageStep('previous', { pageIndex: 1, pageCount: 5 })).toBe('Previous page, page 1 of 5');
    expect(describePageStep('next', { pageIndex: 3, pageCount: 5 })).toBe('Next page, page 5 of 5');
    expect(describePageStep('previous', { pageIndex: 0, pageCount: 5 })).toBe('Previous page');
    expect(describePageStep('next', { pageIndex: 4, pageCount: 5 })).toBe('Next page');
  });
});
