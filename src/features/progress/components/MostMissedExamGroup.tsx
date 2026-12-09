import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Divider } from '@/components/Divider';
import { Icon } from '@/components/Icon';
import { openExamDetail } from '@/features/examDetail/openExamDetail';
import { color, font } from '@/theme/theme';
import type { MostMissedGroup } from '../mostMissedGroups';
import type { MostMissedQuestion } from '../weakSpots';
import { describeGroupOpen, formatGroupMeta } from '../weakSpotsText';
import { GroupRetakeButton } from './GroupRetakeButton';
import { MostMissedRow } from './MostMissedRow';

type Props = {
  group: MostMissedGroup;
  busyKey: string | null;
  isRetakeBusy: boolean;
  onRetake: (question: MostMissedQuestion) => void;
  /** The moment the view was opened, for "Dec 5" against "Dec 5, 2025". */
  now: number;
};

/**
 * The questions missed in one exam attempt, with the one retake that brings back every item missed in it. The exam's
 * name is a 44 pt row that opens the exam's detail; the retake button below stays the primary action.
 */
export function MostMissedExamGroup({ group, busyKey, isRetakeBusy, onRetake, now }: Props) {
  return (
    <View>
      <View style={styles.header}>
        <Pressable
          onPress={() => openExamDetail(group.examId)}
          accessibilityRole="button"
          accessibilityLabel={describeGroupOpen(group.examName)}
          android_ripple={{ color: color.ripple }}
          style={({ pressed }) => [styles.examRow, pressed && Platform.OS === 'ios' && styles.pressed]}
        >
          <Text style={styles.exam} numberOfLines={2}>
            {group.examName}
          </Text>
          <Icon name="chevronRight" size={19} color={color.chevron} />
        </Pressable>
        <Text style={styles.meta}>{formatGroupMeta(group, now)}</Text>
      </View>
      {group.questions.map((question, index) => (
        <React.Fragment key={question.key}>
          {index > 0 && <Divider inset={18} />}
          <MostMissedRow question={question} />
        </React.Fragment>
      ))}
      <GroupRetakeButton group={group} busyKey={busyKey} isRetakeBusy={isRetakeBusy} onRetake={onRetake} style={styles.footer} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 18, paddingTop: 4 },
  examRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  pressed: { backgroundColor: color.paper },
  exam: { flex: 1, minWidth: 0, fontFamily: font.rowTitle, fontSize: 14.5, color: color.ink },
  meta: { fontFamily: font.uiRegular, fontSize: 12.5, color: color.inkMuted },
  footer: { paddingHorizontal: 18, paddingTop: 4, paddingBottom: 14 },
});
