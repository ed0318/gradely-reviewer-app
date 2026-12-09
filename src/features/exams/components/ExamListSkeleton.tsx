import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Bone } from '@/components/Bone';
import { Card } from '@/components/Card';
import { space } from '@/theme/theme';
import { EXAMS_LOADING_LABEL } from '../examListText';

const CARDS = [0, 1, 2, 3];

/** The Exams tab while its first page is being read: four card rows of bones, as the Topics list draws. */
export function ExamListSkeleton() {
  return (
    <View style={styles.content} accessible accessibilityLabel={EXAMS_LOADING_LABEL} accessibilityState={{ busy: true }}>
      {CARDS.map((card) => (
        <Card key={card} style={styles.card}>
          <Bone width="56%" height={14} />
          <Bone width="40%" height={9} style={styles.line} />
          <Bone width="30%" height={9} style={styles.line} />
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.gutter, paddingTop: 4, paddingBottom: 32 },
  card: { marginBottom: space.gap, padding: 16, paddingHorizontal: 18 },
  line: { marginTop: 10 },
});
