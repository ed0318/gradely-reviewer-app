import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Divider } from '@/components/Divider';
import { Icon } from '@/components/Icon';
import { openAttemptResults } from '@/features/examDetail/openAttemptResults';
import { color, font } from '@/theme/theme';
import type { MostMissedGroup } from '../mostMissedGroups';
import { describeGroupOpen, formatGroupMeta } from '../weakSpotsText';
import { MostMissedRow } from './MostMissedRow';

type Props = {
  group: MostMissedGroup;
  /** The moment the view was opened, for "Dec 5" against "Dec 5, 2025". */
  now: number;
};

/**
 * The questions last missed in one exam attempt. The header (exam name, how many were missed, the day) is one 44 pt
 * row that opens that attempt's Results, the same summary and review as after finishing it.
 */
export function MostMissedExamGroup({ group, now }: Props) {
  return (
    <View>
      <Pressable
        onPress={() => openAttemptResults(group.sourceAttemptId)}
        accessibilityRole="button"
        accessibilityLabel={describeGroupOpen(group, now)}
        android_ripple={{ color: color.ripple }}
        style={({ pressed }) => [styles.header, pressed && Platform.OS === 'ios' && styles.pressed]}
      >
        <View style={styles.text}>
          <Text style={styles.exam} numberOfLines={2}>
            {group.examName}
          </Text>
          <Text style={styles.meta}>{formatGroupMeta(group, now)}</Text>
        </View>
        <Icon name="chevronRight" size={19} color={color.chevron} />
      </Pressable>
      {group.questions.map((question, index) => (
        <React.Fragment key={question.key}>
          {index > 0 && <Divider inset={18} />}
          <MostMissedRow question={question} />
        </React.Fragment>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 18, paddingVertical: 8 },
  pressed: { backgroundColor: color.paper },
  text: { flex: 1, minWidth: 0, gap: 2 },
  exam: { fontFamily: font.rowTitle, fontSize: 14.5, color: color.ink },
  meta: { fontFamily: font.uiRegular, fontSize: 12.5, color: color.inkMuted },
});
