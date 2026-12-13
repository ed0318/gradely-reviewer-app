import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { IOS, IOS_DIM, PRESS_CLIP, RIPPLE } from '@/theme/press';
import { color, font, radius } from '@/theme/theme';
import type { FeedbackScreenshot } from '../hooks/useFeedbackScreenshot';

type Props = { screenshot: FeedbackScreenshot | null; onPick: () => void; onRemove: () => void };

/** The optional picture: a dashed "Add a screenshot" row, or the chosen one with a way to take it off. */
export function FeedbackScreenshotField({ screenshot, onPick, onRemove }: Props) {
  if (screenshot) {
    return (
      <View style={styles.chosen}>
        <Image source={{ uri: screenshot.uri }} style={styles.thumb} accessibilityIgnoresInvertColors />
        <Text style={styles.chosenLabel}>Screenshot added</Text>
        <Pressable
          android_ripple={RIPPLE}
          style={({ pressed }) => [styles.remove, PRESS_CLIP, IOS && pressed && IOS_DIM]}
          onPress={onRemove}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Remove the screenshot"
        >
          <Icon name="close" size={18} color={color.inkMuted} />
        </Pressable>
      </View>
    );
  }
  return (
    <Pressable android_ripple={RIPPLE} style={({ pressed }) => [styles.add, PRESS_CLIP, IOS && pressed && IOS_DIM]} onPress={onPick} accessibilityRole="button">
      <Icon name="camera" size={20} color={color.primary} />
      <Text style={styles.addLabel}>
        Add a screenshot <Text style={styles.optional}>(optional)</Text>
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 16,
    minHeight: 52,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: color.fieldBorder,
    borderRadius: radius.field,
    backgroundColor: color.surface,
  },
  addLabel: { flex: 1, fontFamily: font.eyebrow, fontSize: 14, color: color.primary },
  optional: { fontFamily: font.uiRegular, color: color.inkMuted },
  chosen: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 16,
    minHeight: 64,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius.field,
    backgroundColor: color.surface,
  },
  thumb: { width: 44, height: 44, borderRadius: 4, backgroundColor: color.paper },
  chosenLabel: { flex: 1, fontFamily: font.ui, fontSize: 14, color: color.ink },
  remove: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
