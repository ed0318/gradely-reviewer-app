import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { IOS, IOS_DIM, RIPPLE } from '@/theme/press';
import { color, font, space } from '@/theme/theme';
import { TEMPLATE_IMPORT_WORDS } from '../templateImportWords';

type Props = { itemId: string; number: number; text: string; isTicked: boolean; isAlreadyIn: boolean; isDisabled?: boolean; onToggle: (itemId: string) => void };

/** One question under an open set. Already in the topic: ticked, off, and says so. */
export const TemplateQuestionRow = React.memo(function TemplateQuestionRow({ itemId, number, text, isTicked, isAlreadyIn, isDisabled = false, onToggle }: Props) {
  const isOff = isAlreadyIn || isDisabled;
  const note = TEMPLATE_IMPORT_WORDS.questions.alreadyIn;
  return (
    <Pressable
      onPress={() => onToggle(itemId)}
      disabled={isOff}
      accessibilityRole="checkbox"
      accessibilityLabel={`Question ${number}, ${text}${isAlreadyIn ? `, ${note}` : ''}`}
      accessibilityState={{ checked: isTicked, disabled: isOff }}
      android_ripple={RIPPLE}
      style={({ pressed }) => [styles.row, isAlreadyIn && styles.dim, IOS && pressed && !isOff && IOS_DIM]}
    >
      <Icon name={isTicked ? 'checkOn' : 'checkOff'} size={22} color={isTicked ? color.primary : color.inkMuted} />
      <View style={styles.text}>
        <Text style={styles.question} numberOfLines={3}>{`${number}. ${text}`}</Text>
        {isAlreadyIn && <Text style={styles.note}>{note}</Text>}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 12, paddingLeft: space.gutter + 12, paddingRight: space.gutter, backgroundColor: color.paper, borderTopWidth: 1, borderColor: color.line },
  dim: { opacity: 0.6 },
  text: { flex: 1, minWidth: 0 },
  question: { fontFamily: font.uiRegular, fontSize: 13.5, lineHeight: 19, color: color.ink },
  note: { fontFamily: font.rowSubtitle, fontSize: 12, color: color.inkMuted, marginTop: 3 },
});
