import React from 'react';
import { StyleSheet, View } from 'react-native';
import { EmptyState } from '@/components/EmptyState';
import { PrimaryPill } from '@/components/PrimaryPill';
import { PILL_HIT_SLOP } from '@/components/touchSlop';
import { TourTarget } from '@/features/tour/TourTarget';
import { scaledControl } from '@/layout/tabletScale';
import { EXAMS_EMPTY_BODY, EXAMS_EMPTY_TITLE } from '../examListText';

/** An empty phone: the words and a navy New exam below them. Search, order and segments stay hidden. */
export function NoExamsYet({ onNewExam }: { onNewExam: () => void }) {
  return (
    <View style={styles.block}>
      <EmptyState icon="exam" title={EXAMS_EMPTY_TITLE} subtitle={EXAMS_EMPTY_BODY} />
      <View style={styles.action}>
        <TourTarget id="exams.emptyNew" hitSlop={PILL_HIT_SLOP}>
          <PrimaryPill label="New exam" icon="add" tone="navy" style={styles.pill} onPress={onNewExam} />
        </TourTarget>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { flex: 1 },
  action: { alignItems: 'center', paddingBottom: 48, marginTop: -16 },
  pill: { height: scaledControl(46) },
});
