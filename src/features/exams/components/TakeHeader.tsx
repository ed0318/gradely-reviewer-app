import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { MusicHeaderButton } from '@/features/music/components/MusicHeaderButton';
import type { HeaderMusicState } from '@/features/music/musicWording';
import { useIsLargeText } from '@/layout/useIsLargeText';
import { ProgressBar } from '@/components/ProgressBar';
import { SeasonHeaderBlock } from '@/components/season/SeasonHeaderBlock';
import { ACTIVE_THEME } from '@/theme/seasons';
import { color, font, radius, space } from '@/theme/theme';
import { HEADER_MAX_FONT_SCALE } from '../examReadingStyle';
import { describeOpenQuestionMap } from '../questionMapCells';
import { ExamFlagButton } from './ExamFlagButton';
import { ExamTimerChip, type ExamClock } from './ExamTimerChip';

type Props = {
  position: number;
  total: number;
  isFlagged: boolean;
  line: string;
  clock: React.MutableRefObject<ExamClock>;
  isClockRunning: boolean;
  onQuit: () => void;
  onOpenQuestionMap: () => void;
  onToggleFlag: () => void;
  onPause: () => void;
  /** Shown only while "Music during exams" is on: its state for the dot and the spoken label, and what opens the player. */
  music?: { state: HeaderMusicState; onOpen: () => void };
};

/** Quit, "7 / 30", Flag, the progress bar, and the exam's line with the time taken. */
export function TakeHeader({ position, total, isFlagged, line, clock, isClockRunning, onQuit, onOpenQuestionMap, onToggleFlag, onPause, music }: Props) {
  // At large text the exam line gets two lines and the timer drops under it, so a long name is not cut to one word.
  const isLargeText = useIsLargeText();
  return (
    <SeasonHeaderBlock clearRight>
    <View style={styles.root}>
      <View style={styles.top}>
        <Pressable onPress={onQuit} style={[styles.quit, music && styles.quitWithMusic]} hitSlop={6} accessibilityRole="button" accessibilityLabel="Quit the exam">
          <Icon name="close" size={18} color={color.headerInkMuted} />
          <Text style={styles.quitLabel} maxFontSizeMultiplier={HEADER_MAX_FONT_SCALE}>Quit</Text>
        </Pressable>
        <Pressable onPress={onOpenQuestionMap} style={styles.countButton} hitSlop={6} accessibilityRole="button" accessibilityLabel={describeOpenQuestionMap(position, total)}>
          <Text style={styles.count} maxFontSizeMultiplier={HEADER_MAX_FONT_SCALE}>
            {position} <Text style={styles.total}>/ {total}</Text>
          </Text>
          <Icon name="grid" size={16} color={color.headerInkMuted} />
        </Pressable>
        <View style={styles.right}>
        {music ? <MusicHeaderButton state={music.state} onPress={music.onOpen} /> : null}
        <ExamFlagButton isFlagged={isFlagged} onPress={onToggleFlag} />
        </View>
      </View>
      <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: total, now: position }} accessibilityLabel={`Question ${position} of ${total}`} style={styles.bar}>
        <ProgressBar progress={position / total} />
      </View>
      <View style={[styles.line, isLargeText && styles.lineStacked]}>
        <Text style={[styles.lineText, !isLargeText && styles.lineTextFill]} numberOfLines={isLargeText ? 2 : 1} maxFontSizeMultiplier={HEADER_MAX_FONT_SCALE}>
          {line}
        </Text>
        <ExamTimerChip clock={clock} isRunning={isClockRunning} onPause={onPause} />
      </View>
    </View>
    </SeasonHeaderBlock>
  );
}

const IS_SEASONAL = ACTIVE_THEME !== 'classic';

const styles = StyleSheet.create({
  root: { gap: 10, paddingHorizontal: space.gutter, paddingTop: 4, paddingBottom: 12, // In a seasonal build the block around the header draws its colour and edge.
    ...(IS_SEASONAL ? {} : { backgroundColor: color.surface, borderBottomWidth: 1, borderBottomColor: color.line }) },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  quit: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 60 },
  quitLabel: { fontFamily: font.eyebrow, fontSize: 14, color: color.headerInkMuted },
  // The count is the way into the question list: a bordered pill with a grid glyph, so it reads as a button.
  countButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderRadius: radius.field, borderWidth: 1, borderColor: color.headerInkMuted },
  count: { fontFamily: font.monoStrong, fontSize: 14, color: color.headerInk },
  total: { color: color.headerInkMuted },
  // Quit as wide as the two buttons on the right, so the count stays centred.
  quitWithMusic: { minWidth: 88 },
  right: { flexDirection: 'row', alignItems: 'center', marginRight: -10 },
  bar: { flexDirection: 'row' },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  lineStacked: { flexDirection: 'column', alignItems: 'flex-start', gap: 4 },
  lineText: { fontFamily: font.ui, fontSize: 13, color: color.headerInkMuted },
  lineTextFill: { flex: 1 },
});
