import React from 'react';
import { StyleSheet, View } from 'react-native';
import { InfoNote } from '@/components/InfoNote';
import { space } from '@/theme/theme';

const TEXT = 'Points are not real money. You cannot sell them or change them into money. They pay for exams in the app.';

/** On the Buy screen, above the Buy button, for everyone: points are not money. Read as one line. */
export function PointsNotMoneyNote() {
  return (
    <View accessible accessibilityLabel={TEXT} style={styles.root}>
      <InfoNote icon="info" text={TEXT} />
    </View>
  );
}

const styles = StyleSheet.create({ root: { paddingHorizontal: space.gutter, paddingBottom: 10 } });
