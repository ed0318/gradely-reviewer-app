import { StyleSheet } from 'react-native';
import { color, font, radius } from '@/theme/theme';

/** The header's own text stops at twice the system size (still WCAG 1.4.4); the question and the answers are never capped. */
export const HEADER_MAX_FONT_SCALE = 2;

/**
 * How the exam take screen reads: the question on its own white card, each answer on its own white option,
 * in Public Sans at a size and line height made for sentences. Every colour is a token no season changes
 * (`surface`, `primary`, `primaryTint`, `fieldBorder`) or `ink` and `inkMuted`, which every season keeps at 4.5:1
 * on white; `examReadingContrast.test.ts` holds each pair to its ratio in all nine themes.
 *
 * Selected options trade a 1 pt edge for a 2 pt one and take one point off the padding, so the words do not move.
 */
export const readingStyle = StyleSheet.create({
  root: { gap: 20 },
  // The shared `Card` supplies the white fill, the `line` edge and `radius.card`; this is only its padding.
  card: { padding: 18 },
  question: { fontFamily: font.ui, fontSize: 18, lineHeight: 28, color: color.ink },

  options: { gap: 12 },
  option: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    minHeight: 56,
    paddingVertical: 13,
    paddingHorizontal: 15,
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: color.fieldBorder,
    backgroundColor: color.surface,
  },
  optionOn: { paddingVertical: 12, paddingHorizontal: 14, borderWidth: 2, borderColor: color.primary, backgroundColor: color.primaryTint },
  // The text's first line sits level with the 28 pt badge: (28 - 24) / 2.
  optionText: { flex: 1, marginTop: 2, fontFamily: font.uiRegular, fontSize: 16, lineHeight: 24, color: color.ink },
  badge: { minWidth: 28, minHeight: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: color.paper },
  badgeOn: { backgroundColor: color.primary },
  letter: { fontFamily: font.ui, fontSize: 14, color: color.inkMuted },
  letterOn: { color: color.onPrimary },

  trueFalseRow: { flexDirection: 'row', gap: 10 },
  trueFalse: {
    flex: 1,
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: color.fieldBorder,
    backgroundColor: color.surface,
  },
  trueFalseOn: { borderWidth: 2, borderColor: color.primary, backgroundColor: color.primaryTint },
  trueFalseLabel: { fontFamily: font.ui, fontSize: 17, color: color.ink },
  trueFalseLabelOn: { color: color.primary },

  typed: {
    minHeight: 52,
    paddingHorizontal: 16,
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: color.fieldBorder,
    backgroundColor: color.surface,
    fontFamily: font.uiRegular,
    fontSize: 17,
    lineHeight: 24,
    color: color.ink,
  },
  essay: { minHeight: 200, paddingTop: 14, paddingBottom: 14, fontFamily: font.uiRegular, fontSize: 17, lineHeight: 26 },

  // Filled, so the ruled paper does not show through behind the button.
  previous: { width: 54, height: 54, alignItems: 'center', justifyContent: 'center', borderRadius: radius.field, borderWidth: 1, borderColor: color.fieldBorder, backgroundColor: color.surface },
  previousOff: { opacity: 0.4 },
});
