import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Icon } from '@/components/Icon';
import { TourTarget } from '@/features/tour/TourTarget';
import { useFloatingBottom } from '@/layout/useFloatingBottom';
import { color, font, space } from '@/theme/theme';

/** The highlighter-yellow "Add question" button floating over the list. The tour points at it only once the topic has questions: an empty topic has Write a question. */
export function AddQuestionButton({ onPress, isBusy, isPointedAt = true }: { onPress: () => void; isBusy: boolean; isPointedAt?: boolean }) {
  // Absolute, so Screen's padding does not apply: the offset has to clear the system bar itself.
  const bottom = useFloatingBottom();
  return (
    // The tour's wrapper floats where the button did, so the button inside is laid out as before.
    <TourTarget id="topic.addQuestion" isEnabled={isPointedAt} style={[styles.floating, { bottom }]}>
      <Pressable
        onPress={onPress}
        disabled={isBusy}
        style={({ pressed }) => [styles.root, pressed && { opacity: 0.85 }]}
        accessibilityRole="button"
        accessibilityLabel="Add question"
        accessibilityState={{ disabled: isBusy, busy: isBusy }}
      >
        <Icon name="add" size={22} color={color.ink} />
        <Text style={styles.label}>Add question</Text>
      </Pressable>
    </TourTarget>
  );
}

const styles = StyleSheet.create({
  floating: { position: 'absolute', right: space.gutter },
  root: {
    height: 56,
    paddingHorizontal: 20,
    borderRadius: 999,
    backgroundColor: color.highlight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    elevation: 6,
    shadowColor: color.ink,
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
  },
  label: { fontFamily: font.uiBold, fontSize: 15, color: color.ink },
});
