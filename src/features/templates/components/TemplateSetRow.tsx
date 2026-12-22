import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { IOS, IOS_DIM, RIPPLE } from '@/theme/press';
import { color, font, space } from '@/theme/theme';
import { describeHideSet, describeSetLine, describeSetLineWithGrades, describeShowSet } from '../templateImportWords';
import type { SetTickState } from '../templatePickerRows';

type Props = {
  templateId: string;
  title: string;
  questionCount: number;
  /** The set's grades as words ('Grade 5', 'Grades 4 to 6'), shown after the count and read with it. Null for College and Board exam. */
  gradesText?: string | null;
  alreadyInCount: number;
  tickState: SetTickState;
  isExpanded: boolean;
  isDisabled?: boolean;
  onToggle: (templateId: string) => void;
  onExpand: (templateId: string) => void;
};

/** One set: its box and title are one checkbox (all, some or none of what is left), and a separate arrow opens its questions. */
export const TemplateSetRow = React.memo(function TemplateSetRow({ templateId, title, questionCount, gradesText = null, alreadyInCount, tickState, isExpanded, isDisabled = false, onToggle, onExpand }: Props) {
  const countLine = describeSetLine(questionCount, alreadyInCount);
  const line = describeSetLineWithGrades(countLine, gradesText);
  const isWhollyIn = alreadyInCount >= questionCount;
  const isOff = isWhollyIn || isDisabled;
  const icon = tickState === 'all' ? 'checkOn' : tickState === 'some' ? 'checkMixed' : 'checkOff';
  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => onToggle(templateId)}
        disabled={isOff}
        accessibilityRole="checkbox"
        accessibilityLabel={`${title}, ${line}`}
        accessibilityState={{ checked: tickState === 'all' ? true : tickState === 'some' ? 'mixed' : false, disabled: isOff }}
        android_ripple={RIPPLE}
        style={({ pressed }) => [styles.check, isWhollyIn && styles.dim, IOS && pressed && !isOff && IOS_DIM]}
      >
        <Icon name={icon} size={24} color={tickState === 'none' ? color.inkMuted : color.primary} />
        <View style={styles.text}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.line}>{line}</Text>
        </View>
      </Pressable>
      <Pressable
        onPress={() => onExpand(templateId)}
        accessibilityRole="button"
        accessibilityLabel={isExpanded ? describeHideSet(title) : describeShowSet(title)}
        accessibilityState={{ expanded: isExpanded }}
        android_ripple={RIPPLE}
        style={styles.arrow}
      >
        <Icon name={isExpanded ? 'chevronUp' : 'expandMore'} size={22} color={color.chevron} />
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: color.surface, borderTopWidth: 1, borderColor: color.line, paddingLeft: space.gutter },
  check: { flex: 1, minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  dim: { opacity: 0.6 },
  text: { flex: 1, minWidth: 0 },
  title: { fontFamily: font.rowTitle, fontSize: 14.5, color: color.ink },
  line: { fontFamily: font.rowSubtitle, fontSize: 12.5, color: color.inkMuted, marginTop: 2 },
  arrow: { width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});
