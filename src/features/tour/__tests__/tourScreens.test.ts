import { describe, expect, it } from 'vitest';
import { isTabPath, isTourHiddenOn } from '../tourScreens';

describe('where the card sits above the tab bar', () => {
  it('is the five tabs', () => {
    for (const path of ['/', '/topics', '/exams', '/progress', '/points']) expect(isTabPath(path)).toBe(true);
  });

  it('is not Settings or a detail screen', () => {
    for (const path of ['/settings', '/exams/abc', '/topic/abc', '/points/history']) expect(isTabPath(path)).toBe(false);
  });
});

describe('where the tour hides', () => {
  it('hides on taking an exam and on sending points, and nowhere else', () => {
    expect(isTourHiddenOn('/exam/3f2a/take')).toBe(true);
    expect(isTourHiddenOn('/points/send')).toBe(true);
    for (const path of ['/', '/exam/new', '/exam/3f2a/results', '/exams/3f2a', '/points', '/points/buy', '/settings']) expect(isTourHiddenOn(path)).toBe(false);
  });
});
