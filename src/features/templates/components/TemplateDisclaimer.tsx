import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { color, font } from '@/theme/theme';
import { TEMPLATE_WORDS } from '../templateWords';

/** What the questions are, and are not (D-C12). Under the template list and on a board topic. */
export function TemplateDisclaimer() {
  return <Text style={styles.text}>{TEMPLATE_WORDS.disclaimer}</Text>;
}

const styles = StyleSheet.create({
  text: { fontFamily: font.uiRegular, fontSize: 12, lineHeight: 17, color: color.inkMuted },
});
