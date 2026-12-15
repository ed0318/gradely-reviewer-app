import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { color, space } from '@/theme/theme';

type Props = {
  /** Exams made from the topic. With none there is nothing for Progress to show, so there is no link. */
  examCount: number;
  onPress: () => void;
};

/** A quiet link under the topic's two buttons: Progress with this topic chosen. The label wraps at large text. */
export function SeeTopicProgressLink({ examCount, onPress }: Props) {
  if (examCount <= 0) return null;
  return (
    <View style={styles.root}>
      <Button
        label="See progress for this topic"
        variant="quiet"
        onPress={onPress}
        accessibilityHint="Opens the Progress tab with this topic chosen"
        leading={<Icon name="progress" size={16} color={color.inkMuted} />}
        trailing={<Icon name="chevronRight" size={16} color={color.chevron} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: space.gutter },
});
