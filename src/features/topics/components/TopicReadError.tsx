import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { space } from '@/theme/theme';
import { FILL_RETRY_LABEL } from '../topicFilterMessages';

/** The questions could not be read from this phone, with a way to try again. */
export function TopicReadError({ onRetry }: { onRetry: () => void }) {
  return (
    <View>
      <EmptyState inline icon="error" title="Couldn't read the questions" subtitle="Something went wrong reading them from this phone." />
      <Button label={FILL_RETRY_LABEL} variant="outline" onPress={onRetry} style={styles.action} />
    </View>
  );
}

const styles = StyleSheet.create({
  action: { marginHorizontal: space.gutter, marginTop: 8 },
});
