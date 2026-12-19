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
  root: { gap: 16 },
  // The shared `Card` supplies the white fill, the `line` edge and `radius.card`; this is only its padding.
  card: { padding: 16 },
  question: { fontFamily: font.rowTitle, fontSize: 20, lineHeight: 28, color: color.ink },

  options: { gap: 10 },
  option: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    minHeight: 56,
    paddingVertical: 13,
    paddingHorizontal: 15,
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: color.fieldBorder,
    backgroundColor: color.surface,
  },
  optionOn: { paddingVertical: 12, paddingHorizontal: 14, borderWidth: 2, borderColor: color.primary, backgroundColor: color.primaryTint },
  // The text's first line sits level with the 32 pt badge: (32 - 24) / 2.
  optionText: { flex: 1, marginTop: 4, fontFamily: font.ui, fontSize: 17, lineHeight: 24, color: color.ink },
  badge: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: color.paper },
  badgeOn: { backgroundColor: color.primary },
  letter: { fontFamily: font.monoStrong, fontSize: 14, color: color.inkMuted },
  letterOn: { color: color.onPrimary },

  trueFalseRow: { flexDirection: 'row', gap: 10 },
  trueFalse: {
    flex: 1,
    minHeight: 64,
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
  trueFalseLabel: { fontFamily: font.rowTitle, fontSize: 20, color: color.ink },
  trueFalseLabelOn: { color: color.primary },

  typed: {
    minHeight: 52,
    paddingHorizontal: 16,
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: color.fieldBorder,
    backgroundColor: color.surface,
    fontFamily: font.ui,
    fontSize: 17,
    lineHeight: 24,
    color: color.ink,
  },
  essay: { minHeight: 200, paddingTop: 14, paddingBottom: 14, fontFamily: font.uiRegular, fontSize: 16 },

  // Filled, so the ruled paper does not show through behind the button.
  previous: { width: 54, height: 54, alignItems: 'center', justifyContent: 'center', borderRadius: radius.field, borderWidth: 1, borderColor: color.fieldBorder, backgroundColor: color.surface },
  previousOff: { opacity: 0.4 },
});
