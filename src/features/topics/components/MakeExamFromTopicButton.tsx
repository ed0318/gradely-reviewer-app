import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { color, font, space } from '@/theme/theme';

type Props = {
  questionCount: number;
  onPress: () => void;
};

/**
 * The way to make an exam from the topic, under its header. It is not in the header itself:
 * a navy button on a dark seasonal header would all but disappear.
 */
export function MakeExamFromTopicButton({ questionCount, onPress }: Props) {
  const isEmpty = questionCount === 0;
  return (
    <View style={styles.root}>
      <Button
        label="Make an exam from this topic"
        onPress={onPress}
        isDisabled={isEmpty}
        accessibilityLabel={isEmpty ? 'Make an exam from this topic. Add a question first.' : 'Make an exam from this topic'}
        leading={<Icon name="exam" size={18} color={isEmpty ? color.inkMuted : color.onPrimary} />}
      />
      {isEmpty && <Text style={styles.hint}>No questions yet. Add one to make an exam.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: space.gutter, paddingTop: 4, paddingBottom: 12, gap: 10 },
  hint: { fontFamily: font.uiRegular, fontSize: 12.5, color: color.inkMuted },
});
