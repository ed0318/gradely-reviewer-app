import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { color, space } from '@/theme/theme';

/**
 * The way to make an exam from the topic, under its header. It is not in the header itself:
 * a navy button on a dark seasonal header would all but disappear. A topic with no questions does not draw it.
 */
export function MakeExamFromTopicButton({ onPress }: { onPress: () => void }) {
  return (
    <View style={styles.root}>
      <Button label="Make an exam from this topic" onPress={onPress} leading={<Icon name="exam" size={18} color={color.onPrimary} />} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: space.gutter, paddingTop: 4, paddingBottom: 8 },
});
