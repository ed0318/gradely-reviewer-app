import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { color, font, space } from '@/theme/theme';
import { TEMPLATE_IMPORT_WORDS } from '../templateImportWords';

/** What the template questions are, and are not: muted and small, at the foot of the question screen only. */
export function TemplateDisclaimer() {
  return <Text style={styles.text}>{TEMPLATE_IMPORT_WORDS.disclaimer}</Text>;
}

const styles = StyleSheet.create({
  text: { fontFamily: font.uiRegular, fontSize: 12, lineHeight: 17, color: color.inkMuted, paddingHorizontal: space.gutter, paddingTop: 18, paddingBottom: 24 },
});
