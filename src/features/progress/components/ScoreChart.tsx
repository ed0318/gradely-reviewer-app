import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { Card } from '@/components/Card';
import { useIsLargeText } from '@/layout/useIsLargeText';
import { color, font } from '@/theme/theme';
import { BAR_GAP, CHART_BAR_COUNT, CHART_HEIGHT, describeChart, layoutChartBars, type ChartBar, type ChartInput } from '../chartBars';

const OLDER_BAR = color.onNavyMuted;
const SIDE_PADDING = 4;
const GRID_STEP = 23;
const LABEL_GAP = 3;

/** A bar with square bottom corners and rounded top ones, as one path. */
function barPath(bar: ChartBar): string {
  const top = CHART_HEIGHT - bar.height;
  const r = Math.min(3, bar.height, bar.width / 2);
  const right = bar.x + bar.width;
  return `M${bar.x} ${CHART_HEIGHT}V${top + r}Q${bar.x} ${top} ${bar.x + r} ${top}H${right - r}Q${right} ${top} ${right} ${top + r}V${CHART_HEIGHT}Z`;
}

type Props = {
  inputs: ChartInput[];
  tries: number;
  /** How many bars the chart holds: 6 on an exam, 10 on Progress. It sets the title's "Last N" and, over 6, thins the labels at large text. */
  barCount?: number;
  /** "#3" under each bar. Off on Progress, where the bars are different exams. */
  showAttemptNumbers?: boolean;
  /** Replaces the title. */
  title?: string;
  /** Replaces the one spoken sentence. */
  accessibilityLabel?: string;
};

/** The last scores as bars, the latest in navy. `inputs` run oldest to newest. */
export function ScoreChart({ inputs, tries, barCount = CHART_BAR_COUNT, showAttemptNumbers = true, title: titleOverride, accessibilityLabel }: Props) {
  const isLargeText = useIsLargeText();
  // Ten labels do not fit at large text: only the newest keeps its percent, the summary line carries the rest.
  const isDense = barCount > CHART_BAR_COUNT;
  const isThinned = isLargeText && isDense;
  // Dense bars are narrow: a label takes the bar and the gap around it, so "100%" stays on one line, at a fixed size (the drawing is).
  const labelSpread = isDense ? BAR_GAP / 2 : 0;
  const [width, setWidth] = useState(0);
  const handleLayout = useCallback((event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width), []);
  const bars = useMemo(() => layoutChartBars(inputs, width - SIDE_PADDING * 2), [inputs, width]);
  const title = titleOverride ?? (tries > barCount ? `Last ${barCount} attempts` : 'Score per attempt');

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel ?? describeChart(inputs)}>
      <Card style={styles.root}>
        <Text style={styles.title}>{title}</Text>
        <View style={styles.plot} onLayout={handleLayout}>
          {width > 0 && (
            <>
              <Svg width={width} height={CHART_HEIGHT} style={StyleSheet.absoluteFill}>
                {Array.from({ length: Math.floor(CHART_HEIGHT / GRID_STEP) + 1 }, (_, index) => {
                  const y = CHART_HEIGHT - index * GRID_STEP - 0.5;
                  return <Line key={index} x1={0} x2={width} y1={y} y2={y} stroke={color.ruling} strokeWidth={1} />;
                })}
                <Path d={bars.map(barPath).join('')} fill={OLDER_BAR} transform={`translate(${SIDE_PADDING} 0)`} />
                {bars.length > 0 && <Path d={barPath(bars[bars.length - 1])} fill={color.primary} transform={`translate(${SIDE_PADDING} 0)`} />}
              </Svg>
              {bars.filter((bar) => !isThinned || bar.isLatest).map((bar) => (
                <Text
                  key={bar.x}
                  numberOfLines={1}
                  allowFontScaling={!isDense}
                  style={[styles.percent, { left: SIDE_PADDING + bar.x - labelSpread, width: bar.width + labelSpread * 2, bottom: bar.height + LABEL_GAP }, bar.isLatest && styles.latest]}
                >
                  {bar.percent}%
                </Text>
              ))}
            </>
          )}
        </View>
        {showAttemptNumbers && (
          <View style={styles.numbers}>
            {bars.map((bar) => (
              <Text key={bar.x} style={[styles.number, { left: SIDE_PADDING + bar.x, width: bar.width }]}>
                #{bar.attemptNumber}
              </Text>
            ))}
          </View>
        )}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 6, paddingTop: 12, paddingBottom: 10, paddingHorizontal: 18 },
  title: { fontFamily: font.rowTitle, fontSize: 13, color: color.ink },
  plot: { height: CHART_HEIGHT },
  percent: { position: 'absolute', textAlign: 'center', fontFamily: font.monoStrong, fontSize: 10, color: color.inkMuted },
  latest: { color: color.primary },
  numbers: { height: 14 },
  number: { position: 'absolute', textAlign: 'center', fontFamily: font.uiRegular, fontSize: 10, color: color.inkMuted },
});
