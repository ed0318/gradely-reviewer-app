import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({ Platform: { OS: 'ios' }, StyleSheet: { create: <T,>(styles: T) => styles } }));

const { color, font } = await import('@/theme/theme');
const { HEADER_MAX_FONT_SCALE, readingStyle } = await import('../examReadingStyle');

describe('the exam reading style', () => {
  it('sets the question in Public Sans SemiBold 20/28 on ink', () => {
    expect(readingStyle.question).toMatchObject({ fontFamily: font.rowTitle, fontSize: 20, lineHeight: 28, color: color.ink });
  });

  it('sets a choice in Public Sans Medium 17/24 and its letter in JetBrains Mono SemiBold', () => {
    expect(readingStyle.optionText).toMatchObject({ fontFamily: font.ui, fontSize: 17, lineHeight: 24, color: color.ink });
    expect(readingStyle.letter.fontFamily).toBe(font.monoStrong);
  });

  it('gives every option a solid surface fill, so no ruling shows behind its words', () => {
    expect(readingStyle.option.backgroundColor).toBe(color.surface);
    expect(readingStyle.trueFalse.backgroundColor).toBe(color.surface);
    expect(readingStyle.typed.backgroundColor).toBe(color.surface);
    expect(readingStyle.previous.backgroundColor).toBe(color.surface);
  });

  it('edges controls in fieldBorder, not the 1.4:1 ledger line', () => {
    for (const style of [readingStyle.option, readingStyle.trueFalse, readingStyle.typed, readingStyle.previous]) {
      expect(style.borderColor).toBe(color.fieldBorder);
    }
  });

  it('shows the picked option by a thicker edge, a tint and a filled badge, with the content not moving', () => {
    expect(readingStyle.optionOn).toMatchObject({ borderWidth: 2, borderColor: color.primary, backgroundColor: color.primaryTint });
    expect(readingStyle.badgeOn.backgroundColor).toBe(color.primary);
    expect(readingStyle.letterOn.color).toBe(color.onPrimary);
    // 1 pt of border traded for 1 pt of padding on every side.
    expect(readingStyle.option.paddingVertical - readingStyle.optionOn.paddingVertical).toBe(1);
    expect(readingStyle.option.paddingHorizontal - readingStyle.optionOn.paddingHorizontal).toBe(1);
  });

  it('keeps every target at its size', () => {
    expect(readingStyle.option.minHeight).toBeGreaterThanOrEqual(56);
    expect(readingStyle.trueFalse.minHeight).toBe(64);
    expect(readingStyle.typed.minHeight).toBe(52);
    expect(readingStyle.previous).toMatchObject({ width: 54, height: 54 });
  });

  it('caps only the header text, at twice the system size', () => {
    expect(HEADER_MAX_FONT_SCALE).toBe(2);
  });
});
