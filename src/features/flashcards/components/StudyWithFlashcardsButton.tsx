import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { color, space } from '@/theme/theme';

type Props = { questionCount: number; onPress: () => void };

/**
 * Under "Make an exam" on the topic screen. Outlined, so the exam stays the one primary action.
 * It is free and offline, so it never mentions points. With no questions it is off; the hint
 * under Make an exam already says why.
 */
export function StudyWithFlashcardsButton({ questionCount, onPress }: Props) {
  const isEmpty = questionCount === 0;
  return (
    <View style={styles.root}>
      <Button
        label="Study with flashcards"
        variant="outline"
        onPress={onPress}
        isDisabled={isEmpty}
        accessibilityLabel={isEmpty ? 'Study with flashcards. Add a question first.' : 'Study with flashcards'}
        leading={<Icon name="gallery" size={18} color={isEmpty ? color.inkMuted : color.primary} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: space.gutter, paddingBottom: 12 },
});
