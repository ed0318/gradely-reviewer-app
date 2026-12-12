import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Icon } from '@/components/Icon';
import { SeasonHeaderBlock } from '@/components/season/SeasonHeaderBlock';
import { TourTarget } from '@/features/tour/TourTarget';
import { ACTIVE_THEME } from '@/theme/seasons';
import { color, font, space } from '@/theme/theme';
import { calculatePercent, formatDuration, formatScorePoints } from '../formatExam';

type Props = {
  attemptNumber: number;
  examName: string;
  score: number;
  totalPoints: number;
  elapsedSeconds: number;
  changeText: string | null;
  remark: string | null;
  onDelete: () => void;
};

/** The navy band: Done, the attempt, the score big, the percent, the change from last time and a remark in the margin's handwriting. */
export function ResultsHeader({ attemptNumber, examName, score, totalPoints, elapsedSeconds, changeText, remark, onDelete }: Props) {
  const done = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));
  const percent = calculatePercent(score, totalPoints);
  return (
    <SeasonHeaderBlock clearRight>
    <View style={styles.root}>
      <View style={styles.top}>
        {/* Done goes back, so while the tour points at Back it is the one to light here. */}
        <TourTarget id="nav.back">
          <Pressable onPress={done} style={styles.done} accessibilityRole="button" accessibilityLabel="Done">
            <Text style={styles.doneLabel}>Done</Text>
          </Pressable>
        </TourTarget>
        <Text style={styles.attempt}>ATTEMPT {attemptNumber}</Text>
        <Pressable onPress={onDelete} style={styles.trash} accessibilityRole="button" accessibilityLabel="Delete this exam">
          <Icon name="delete" size={20} color={ON_HEADER_MUTED} />
        </Pressable>
      </View>
      <Text style={styles.name} numberOfLines={2}>
        {examName}
      </Text>
      <View style={styles.scoreRow} accessible accessibilityLabel={`Score ${formatScorePoints(score)} out of ${formatScorePoints(totalPoints)}, ${percent} percent`}>
        <Text style={styles.score}>
          {formatScorePoints(score)}
          <Text style={styles.total}>/{formatScorePoints(totalPoints)}</Text>
        </Text>
        <View style={styles.side}>
          <Text style={styles.percent}>{percent}%</Text>
          {changeText && (
            <View style={styles.change}>
              <Text style={styles.changeText}>{changeText}</Text>
            </View>
          )}
        </View>
      </View>
      <Text style={styles.time}>Time taken {formatDuration(elapsedSeconds)}</Text>
      {remark && <Text style={styles.remark}>{remark}</Text>}
    </View>
    </SeasonHeaderBlock>
  );
}

// The navy band is the classic book's; a seasonal build draws the season's header colours instead.
const IS_SEASONAL = ACTIVE_THEME !== 'classic';
const ON_HEADER = IS_SEASONAL ? color.headerInk : color.onPrimary;
const ON_HEADER_MUTED = IS_SEASONAL ? color.headerInkMuted : color.onNavyMuted;
const REMARK = IS_SEASONAL ? color.headerInk : color.highlight;

const styles = StyleSheet.create({
  root: { gap: 8, paddingHorizontal: space.gutter, paddingTop: 4, paddingBottom: 18, ...(IS_SEASONAL ? {} : { backgroundColor: color.primary }) },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  done: { height: 44, justifyContent: 'center', minWidth: 56 },
  doneLabel: { fontFamily: font.rowTitle, fontSize: 15, color: ON_HEADER },
  attempt: { fontFamily: font.eyebrow, fontSize: 12, letterSpacing: 1, color: ON_HEADER_MUTED },
  trash: { width: 56, height: 44, alignItems: 'flex-end', justifyContent: 'center' },
  name: { fontFamily: font.uiRegular, fontSize: 14, color: ON_HEADER_MUTED },
  scoreRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 14 },
  score: { fontFamily: font.title, fontSize: 68, lineHeight: 72, color: ON_HEADER },
  total: { fontSize: 32, color: ON_HEADER_MUTED },
  side: { gap: 4, paddingBottom: 6, flexShrink: 1 },
  percent: { fontFamily: font.monoStrong, fontSize: 18, color: ON_HEADER },
  change: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: color.highlight },
  changeText: { fontFamily: font.uiBold, fontSize: 12, color: color.ink },
  time: { fontFamily: font.uiRegular, fontSize: 12, color: ON_HEADER_MUTED },
  remark: { fontFamily: font.hand, fontSize: 17, color: REMARK },
});
