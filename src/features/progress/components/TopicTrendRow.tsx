import React, { memo, useCallback } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { Icon } from '@/components/Icon';
import { LARGE_TEXT } from '@/layout/useLayout';
import { color, font } from '@/theme/theme';
import type { TopicTrend } from '../weakSpots';
import { describeTopicRow, describeTrend } from '../weakSpotsText';
import { StudyTopicLink } from './StudyTopicLink';
import { TrendBars } from './TrendBars';

/** One topic: its latest percent, its last scores as bars and how that compares with the first try. Opens the topic. */
export const TopicTrendRow = memo(function TopicTrendRow({ trend }: { trend: TopicTrend }) {
  const isLargeText = useWindowDimensions().fontScale > LARGE_TEXT;
  const open = useCallback(() => router.push({ pathname: '/topic/[id]', params: { id: trend.topicId } }), [trend.topicId]);
  return (
    <View>
    <Pressable
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={describeTopicRow(trend)}
      android_ripple={{ color: color.ripple }}
      style={({ pressed }) => [styles.row, pressed && Platform.OS === 'ios' && styles.pressed]}
    >
      <View style={styles.body}>
        <View style={styles.top}>
          <Text style={styles.title} numberOfLines={1}>
            {trend.title}
          </Text>
          <Text style={styles.percent}>{trend.latestPercent}%</Text>
        </View>
        {/* At large text the bars drop under the words, so neither is squeezed. */}
        <View style={[styles.bottom, isLargeText && styles.bottomStacked]}>
          <TrendBars percents={trend.percents} />
          <Text style={styles.change}>{describeTrend(trend).line}</Text>
        </View>
      </View>
      <Icon name="chevronRight" size={19} color={color.chevron} />
    </Pressable>
    <StudyTopicLink topicId={trend.topicId} topicTitle={trend.title} />
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: 18, paddingVertical: 10 },
  pressed: { backgroundColor: color.paper },
  body: { flex: 1, minWidth: 0, gap: 6 },
  top: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  title: { flex: 1, fontFamily: font.rowTitle, fontSize: 14.5, color: color.ink },
  percent: { fontFamily: font.monoStrong, fontSize: 17, color: color.ink },
  bottom: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  bottomStacked: { flexDirection: 'column-reverse', alignItems: 'flex-start', gap: 6 },
  change: { flexShrink: 1, fontFamily: font.uiRegular, fontSize: 12.5, color: color.inkMuted },
});
