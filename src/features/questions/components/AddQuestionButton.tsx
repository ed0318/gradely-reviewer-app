import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Icon } from '@/components/Icon';
import { TourTarget } from '@/features/tour/TourTarget';
import { color, font, space } from '@/theme/theme';

/** The highlighter-yellow "Add question" button floating over the list. */
export function AddQuestionButton({ onPress, isBusy }: { onPress: () => void; isBusy: boolean }) {
  return (
    // The tour's wrapper floats where the button did, so the button inside is laid out as before.
    <TourTarget id="topic.addQuestion" style={styles.floating}>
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
  floating: { position: 'absolute', right: space.gutter, bottom: 24 },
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
